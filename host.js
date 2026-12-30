// نسخة الجوال المنزّلة: لما الصفحة تفتح برّا Claude، هالملف بيعطي app.js نفس الأدوات (قراءة الصور وحفظ الملفات).
// جوّا Claude ما بيعمل إشي.
if (!window.claude) {
  const $ = id => document.getElementById(id), KEY = 'land-shares-key';
  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  const err = (code, e) => Object.assign(new Error(code), { code, cause: e });
  const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(b); });
  let sdk; // المكتبة بتتحمّل أول مرة بنقرأ فيها صورة
  const load = () => sdk ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/anthropic.js'; s.onload = ok; s.onerror = () => { s.remove(); sdk = null; no(err('offline')); }; document.head.append(s); });

  const sample = {
    limits: async () => ({ images: { maxCount: 3 } }),
    async json(prompt, { images, signal, modelTier }) {
      const apiKey = getKey(); if (!apiKey) throw err('no_key');
      await load();
      const A = window.Anthropic, client = new A({ apiKey, dangerouslyAllowBrowser: true });
      const content = await Promise.all(images.map(async b => ({ type: 'image', source: { type: 'base64', media_type: b.type, data: await b64(b) } })));
      content.push({ type: 'text', text: prompt });
      let m;
      try {
        m = await client.beta.messages.stream({
          model: 'claude-opus-5-6', max_tokens: 32000, output_config: { effort: modelTier === 'complex' ? 'high' : 'medium' },
          betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', messages: [{ role: 'user', content }],
        }, { signal }).finalMessage();
      } catch (e) {
        if (e instanceof A.APIUserAbortError) throw err('aborted', e);
        if (e instanceof A.AuthenticationError || e instanceof A.PermissionDeniedError) throw err('bad_key', e);
        if (e instanceof A.RateLimitError) throw err('rate_limited', e);
        if (e instanceof A.APIConnectionError) throw err('offline', e);
        if (e instanceof A.APIError && /credit balance/i.test(e.message)) throw err('no_credit', e);
        throw e;
      }
      if (m.stop_reason !== 'end_turn') throw err('stopped_' + m.stop_reason);
      const t = m.content.filter(b => b.type === 'text').map(b => b.text).join('');
      return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    },
  };
  const downloads = {
    async save({ filename, data }) {
      const file = new File([data], filename, { type: data.type || 'application/octet-stream' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { return await navigator.share({ files: [file] }); }
        catch (e) { if (e.name === 'AbortError') throw err('declined', e); } // المشاركة ما زبطت: نزّله عادي
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
  };
  window.claude = { use: async n => ({ sample, downloads })[n] || null };

  // ---------- مفتاح Claude ----------
  const drawKey = () => { const k = getKey(); $('key-box').hidden = false; $('key-new').hidden = !!k; $('key-on').hidden = !k; };
  $('b-key').onclick = () => {
    const v = $('k-key').value.trim();
    if (!/^sk-ant-/.test(v)) { $('key-msg').textContent = 'المفتاح لازم يبلّش بـ sk-ant-'; return; }
    try { localStorage.setItem(KEY, v); } catch { $('key-msg').textContent = 'الجهاز ما سمح بالحفظ.'; return; }
    $('k-key').value = ''; $('key-msg').textContent = ''; $('read-msg').textContent = ''; drawKey();
  };
  $('b-unkey').onclick = () => { localStorage.removeItem(KEY); drawKey(); };
  drawKey();

  // ---------- التنزيل على الجوال ----------
  const installed = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('b-install').hidden = false; });
  addEventListener('appinstalled', () => { $('b-install').hidden = true; });
  $('b-install').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('b-install').hidden = true; };
  if (!installed && /iPhone|iPad/.test(navigator.userAgent)) $('ios-install').hidden = false;
  navigator.serviceWorker?.register('sw.js').catch(console.error);
  navigator.storage?.persist?.().catch(() => {});
}
