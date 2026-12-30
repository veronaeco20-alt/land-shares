// محرك حاسبة حصص الأراضي: نفس معادلات ملف الإكسل، وقراءة الحصص المكتوبة بالكلمات.
// بدون أي واجهة، فبينفحص لحاله: node land-shares/test.js
(function (root) {
  // ---------- أرقام ----------
  const latin = s => String(s ?? '')
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0)
    .replace(/٫/g, '.').replace(/[٬،]/g, ',');

  // رقم من نص، أو null إذا فاضي أو مش مفهوم. الفاصلة قبل ثلاث خانات فاصلة آلاف، وغير هيك عشرية.
  function num(s) {
    if (typeof s === 'number') return isFinite(s) ? s : null;
    let t = latin(s).replace(/[\s\u200e\u200f]/g, '');
    if (!t) return null;
    t = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
    return /^\d*\.?\d+$|^\d+\.$/.test(t) ? parseFloat(t) : null;
  }

  // حصة: «1122» أو كسر «1/8». الكسر من كامل القطعة.
  function share(s) {
    const t = latin(s).trim();
    if (!t) return null;
    const p = t.split(/[\/\\]/);
    if (p.length === 1) { const n = num(t); return n > 0 ? { n } : null; }
    const n = num(p[0]), d = num(p[1]);
    return p.length === 2 && n > 0 && d > 0 ? { n, d } : null;
  }

  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const lcm = (a, b) => a / gcd(a, b) * b;

  // ---------- كلمات عربية إلى رقم ----------
  const norm = s => latin(s)
    .replace(/[\u064b-\u065f\u0670\u0640\u200e\u200f]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ئؤ]/g, 'ي').replace(/ء/g, '')
    .replace(/\s+/g, ' ').trim();

  const W = {};
  const put = (v, words) => words.split(' ').forEach(w => { W[norm(w)] = v; });
  put(1, 'واحد واحدة احد احدى'); put(2, 'اثنان اثنين اثنتان اثنتين اثنا اثني اثنتا اثنتي');
  put(3, 'ثلاث ثلاثة'); put(4, 'اربع اربعة'); put(5, 'خمس خمسة'); put(6, 'ست ستة'); put(7, 'سبع سبعة');
  put(8, 'ثمان ثماني ثمانية'); put(9, 'تسع تسعة'); put(10, 'عشر عشرة');
  put(20, 'عشرون عشرين'); put(30, 'ثلاثون ثلاثين'); put(40, 'اربعون اربعين'); put(50, 'خمسون خمسين');
  put(60, 'ستون ستين'); put(70, 'سبعون سبعين'); put(80, 'ثمانون ثمانين'); put(90, 'تسعون تسعين');
  const H = 'مائة مئة ماية مية'.split(' ');
  H.forEach(h => {
    put(100, h);
    [['ثلاث', 300], ['اربع', 400], ['خمس', 500], ['ست', 600], ['سبع', 700], ['ثمان', 800], ['ثماني', 800], ['تسع', 900]]
      .forEach(([u, v]) => put(v, u + h));
  });
  put(200, 'مائتان مائتين مئتان مئتين مايتان مايتين ميتان ميتين مائتا مئتا');
  const THOU = {}, MIL = {};
  'الف الفا الاف آلاف'.split(' ').forEach(w => { THOU[norm(w)] = 1; });
  'الفان الفين'.split(' ').forEach(w => { THOU[norm(w)] = 2; });
  'مليون ملايين مليونا'.split(' ').forEach(w => { MIL[norm(w)] = 1; });
  'مليونان مليونين'.split(' ').forEach(w => { MIL[norm(w)] = 2; });
  const SKIP = new Set(['حصه', 'حصص', 'حصتان', 'حصتين', 'سهم', 'سهما', 'اسهم', 'جزء', 'جزءا', 'جز', 'اجزا', 'فقط', 'لا', 'غير']);
  const FR = { نصف: [1, 2], ثلث: [1, 3], ثلثان: [2, 3], ثلثين: [2, 3], ربع: [1, 4], خمس: [1, 5], سدس: [1, 6], سبع: [1, 7], ثمن: [1, 8], تسع: [1, 9], عشر: [1, 10] };

  // null إذا في كلمة ما بنعرفها: أحسن نحكي «ما قدرنا نتأكد» من رقم غلط.
  function wordsToNumber(text) {
    const toks = norm(text).replace(/[()\[\].:؛;\-–"'«»]/g, ' ').split(' ').filter(Boolean);
    let total = 0, cur = 0, seen = false;
    for (let t of toks) {
      const known = x => x in W || x in THOU || x in MIL || SKIP.has(x) || num(x) != null;
      if (!known(t) && t[0] === 'و') t = t.slice(1);
      if (!t) continue;
      if (!known(t)) return null;
      if (t === 'حصتان' || t === 'حصتين') { cur += 2; seen = true; continue; }
      if (SKIP.has(t)) continue;
      seen = true;
      if (t in MIL) { total += (cur || 1) * MIL[t] * 1e6; cur = 0; }
      else if (t in THOU) { total += (cur || 1) * THOU[t] * 1000; cur = 0; }
      else if (W[t] === 100 && cur % 100 > 2 && cur % 100 < 10) cur += (cur % 100) * 99; // «ثلاث مائة» كلمتين
      else cur += t in W ? W[t] : num(t);
    }
    return seen ? total + cur : null;
  }

  // «الف ومائة حصة من اصل مائة الف حصة» ← {n, d}
  function shareText(text) {
    let t = norm(text).split(/ ?\/ ?(?=[^\d\s])/)[0].trim(); // «... حصة / حجز رسوم»
    if (!t) return null;
    if (/^(كامل|كامله|جميع|كل)( |$)/.test(t)) return { n: 1, d: 1 };
    const digits = t.match(/^(\d[\d,.]*) ?\/ ?(\d[\d,.]*)/);
    if (digits) { const n = num(digits[1]), d = num(digits[2]); return n > 0 && d > 0 ? { n, d } : null; }
    const m = t.match(/^(.*?) (?:من اصل|من) (.+)$/);
    if (!m) {
      const f = FR[t.replace(/ (القطعه|الحصص|المساحه).*$/, '')];
      if (f) return { n: f[0], d: f[1] };
      const n = wordsToNumber(t);
      return n > 0 ? { n } : null;
    }
    const n = /^(حصه|سهم)$/.test(m[1]) ? 1 : wordsToNumber(m[1]), d = wordsToNumber(m[2]);
    return n > 0 && d > 0 ? { n, d } : null;
  }

  // ---------- الحساب ----------
  const N = v => num(v) || 0;
  const pct = v => Math.min(100, N(v)) / 100;
  const r4 = v => Math.round(v * 1e4) / 1e4;

  const streetArea = s => N(s.a) > 0 ? N(s.a) : N(s.l) * N(s.w);

  function calc(p) {
    const owners = p.owners || [];
    const parsed = owners.map(o => share(o.s));
    const fr = parsed.filter(x => x && x.d);
    const ints = parsed.reduce((a, x) => a + (x && !x.d ? x.n : 0), 0);
    let base = N(p.base), auto = !(base > 0);
    if (auto) {
      base = ints;
      if (fr.length) {
        const L = fr.every(x => Number.isInteger(x.d)) ? fr.reduce((a, x) => lcm(a, x.d), 1) : 0;
        base = L > 0 && L < 1e12 ? L : fr[0].d;
      }
    }
    const val = x => x ? (x.d ? x.n / x.d * base : x.n) : 0;
    const shares = parsed.map(val);
    const sum = shares.reduce((a, b) => a + b, 0);

    const streets = (p.streets || []).reduce((a, s) => a + streetArea(s), 0);
    const reg = pct(p.reg), excl = pct(p.excl);
    const side = total => {
      const st = total > 0 ? streets : 0, cut = total * reg, net = total - st - cut;
      return { total, streets: st, reg: cut, net, excluded: net * excl, owners: net * (1 - excl), cutRate: total > 0 ? (st + cut) / total : 0 };
    };
    const deed = side(N(p.dunam) * 1000 + N(p.sqm)), meas = side(N(p.measured));
    const useMeas = meas.total > 0 && p.priceOn === 'measured';
    const price = N(p.price);

    const rows = owners.map((o, i) => {
      const ok = shares[i] > 0 && base > 0, ratio = ok ? shares[i] / base : 0;
      const gross = ratio * deed.total * (1 - excl), net = ratio * deed.owners;
      const netM = meas.total > 0 ? ratio * meas.owners : null;
      return {
        id: o.id, ok, shares: shares[i], ratio, gross, net, cut: gross - net, netM,
        value: price > 0 ? (useMeas ? netM : net) * price : null,
        bad: ok ? !String(o.name || '').trim() : !!(String(o.name || '').trim() || String(o.s || '').trim()),
      };
    });

    const lots = [];
    owners.forEach((o, i) => {
      const g = latin(o.g).trim();
      if (!g || !rows[i].ok) return;
      let L = lots.find(x => x.g === g);
      if (!L) lots.push(L = { g, count: 0, net: 0, netM: meas.total > 0 ? 0 : null });
      L.count++; L.net += rows[i].net; if (L.netM != null) L.netM += rows[i].netM;
    });
    lots.forEach(L => {
      const a = num((p.lots || {})[L.g]);
      L.actual = a; L.diff = a > 0 ? a - (useMeas ? L.netM : L.net) : null;
    });

    let check;
    const gap = r4(sum - base);
    if (deed.total + meas.total <= 0) check = { k: 'todo', t: 'أدخل مساحة القطعة' };
    else if (deed.net < 0 || meas.net < 0) check = { k: 'bad', t: 'الاقتطاعات أكبر من المساحة' };
    else if (sum <= 0) check = { k: 'todo', t: 'أدخل حصص المالكين' };
    else if (gap > 0) check = { k: 'bad', t: 'الحصص تزيد عن الأصل بمقدار ' + fmt(gap, 4), gap };
    else if (gap < 0) check = { k: 'bad', t: 'بقي من الأصل ' + fmt(-gap, 4) + ' حصة', gap };
    else check = { k: 'ok', t: auto ? 'مجموع الحصص هو الأصل' : 'الحصص مطابقة للأصل' };
    return { base, auto, sum, deed, meas, rows, lots, check, count: rows.filter(r => r.ok).length };
  }

  // مساحة من إحداثيات: سطر لكل نقطة «س ص»
  function polygon(text) {
    const pts = [];
    for (const line of latin(text).split('\n')) {
      if (!line.trim()) continue;
      const v = line.trim().split(/[\s,;]+/).map(Number);
      if (v.length > 2) v.splice(0, v.length - 2); // رقم النقطة بالأول
      if (v.length < 2 || v.some(x => !isFinite(x))) return { error: 'في سطر مش مفهوم: ' + line.trim() };
      pts.push(v);
    }
    if (pts.length < 3) return { error: 'أدخل ثلاث نقاط على الأقل' };
    const [x0, y0] = pts[0]; let a = 0, len = 0;
    pts.forEach(([x, y], i) => {
      const [X, Y] = pts[(i + 1) % pts.length];
      a += (x - x0) * (Y - y0) - (X - x0) * (y - y0); len += Math.hypot(X - x, Y - y);
    });
    return { area: Math.abs(a) / 2, length: len, count: pts.length };
  }

  function fmt(v, d = 2) {
    if (v == null || !isFinite(v)) return '';
    return v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d === 2 ? 2 : 0 });
  }

  // ---------- جمع صفحات الكوشان المقروءة ----------
  const str = v => v == null ? '' : String(v).trim();
  const nameKey = s => norm(s).replace(/[^\u0621-\u064a\da-z]/gi, '');

  function waqfPercent(t) {
    const x = norm(t);
    if (!/وقف|موقوف/.test(x)) return null;
    const pc = x.match(/(\d+(?:\.\d+)?) ?%/);
    if (pc) return +pc[1];
    for (const [w, f] of Object.entries(FR)) if (new RegExp('(^| )' + w + '( |$)').test(x)) return f[0] / f[1] * 100;
    return 0;
  }

  function mergePages(pages) {
    const issues = [], owners = [], events = [], seen = new Map();
    const p = { basin: '', parcel: '', village: '', dunam: '', sqm: '', notes: [], waqf: null };
    let of = 0;
    const good = [];
    pages.forEach((g, i) => {
      if (!g || typeof g !== 'object' || g.is_deed === false) { issues.push(`الصورة ${i + 1} مش مبيّنة كوشان، فما انحسبت.`); return; }
      const no = N(g.page), tot = N(g.pages);
      of = Math.max(of, tot);
      if (no && seen.has(no)) { issues.push(`صفحة ${no} مكررة، وانحسبت مرة وحدة.`); return; }
      if (no) seen.set(no, i);
      good.push(g);
    });
    good.sort((a, b) => N(a.page) - N(b.page));
    for (const g of good) {
      for (const k of ['basin', 'parcel', 'village', 'dunam', 'sqm']) {
        const v = str(g[k]);
        if (!v) continue;
        if (!p[k]) p[k] = latin(v);
        else if (norm(p[k]) !== norm(v)) issues.push(`${{ basin: 'رقم الحوض', parcel: 'رقم القطعة', village: 'القرية', dunam: 'الدونمات', sqm: 'الأمتار' }[k]} مختلف بين الصفحات: ${p[k]} و${v}.`);
      }
      const note = str(g.note);
      if (note && !p.notes.some(n => norm(n) === norm(note))) p.notes.push(note);
      for (const e of Array.isArray(g.events) ? g.events : []) events.push({ name: str(e?.name), text: str(e?.text), ref: str(e?.number) });
      for (const o of Array.isArray(g.owners) ? g.owners : []) {
        const name = str(o?.name), text = str(o?.shares_text), w = shareText(text);
        const read = { n: num(o?.shares), d: num(o?.base) };
        let use = w && w.d ? w : read.n > 0 ? { n: read.n, d: read.d || undefined } : w, flag = '';
        if (!use) flag = 'ما انقرت الحصص، اكتبها بإيدك';
        else if (w && w.d && read.n > 0 && (w.n !== read.n || (read.d && w.d !== read.d))) flag = `قراءتين مختلفتين: ${fmt(w.n, 4)} و${fmt(read.n, 4)}. قارن مع الكوشان`;
        else if (o?.unsure) flag = 'الكتابة مش واضحة بالصورة. قارن مع الكوشان';
        else if (!(w && w.d)) flag = 'ما قدرنا نتأكد من الرقم من الكلمات. قارن مع الكوشان';
        owners.push({ name, text, use, flag, note: '' });
      }
    }
    const miss = [];
    for (let i = 1; i <= of; i++) if (!seen.has(i)) miss.push(i);
    if (miss.length) issues.push(`الكوشان ${of} صفحات، وناقص صفحة ${miss.join(' و')}.`);
    if (!owners.length) issues.push('ما لقينا أسماء مالكين بالصور.');
    if (!p.dunam && !p.sqm && good.length) issues.push('ما انقرت مساحة القطعة، اكتبها بإيدك.');

    const ds = [...new Set(owners.filter(o => o.use).map(o => o.use.d))];
    const one = ds.length === 1 && ds[0];
    p.base = one ? String(ds[0]) : '';
    p.owners = owners.map(o => ({
      name: o.name, text: o.text, flag: o.flag, note: o.note,
      s: !o.use ? '' : one || !o.use.d ? String(o.use.n) : o.use.n + '/' + o.use.d,
    }));
    if (ds.length > 1) issues.push('أصل الحصص مش نفسه عند كل المالكين، فانكتبت كسور.');
    for (const e of events) {
      if (!e.text) continue;
      const k = nameKey(e.name), hit = k ? p.owners.filter(o => nameKey(o.name) === k) : [];
      const t = e.text + (e.ref ? ` (${e.ref})` : '');
      hit.forEach(o => { o.note = o.note ? o.note + '، ' + t : t; });
      if (!hit.length && !p.notes.includes(t)) p.notes.push(t);
    }
    for (const n of p.notes) { const w = waqfPercent(n); if (w != null) { p.waqf = { text: n, pct: w, ans: '' }; break; } }
    p.issues = [...new Set(issues)];
    return p;
  }

  const api = { latin, num, share, norm, wordsToNumber, shareText, calc, streetArea, polygon, fmt, mergePages, waqfPercent };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.L = api;
})(typeof self !== 'undefined' ? self : this);
