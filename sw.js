// يخلّي التطبيق يفتح بدون إنترنت. ملفاتنا: الشبكة أولاً (التحديث بيوصل لحاله)، والمكتبات والخطوط: من الكاش أولاً.
const CACHE = 'land-shares-4';
const CORE = ['./', 'logic.js', 'host.js', 'app.js', 'manifest.webmanifest', 'icons/sky2-192.png'];
const LIBS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), ours = u.origin === location.origin;
  if (e.request.method !== 'GET' || (!ours && !LIBS.includes(u.hostname))) return; // api.anthropic.com ما بنلمسه
  const net = () => fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); }
    return r;
  });
  const hit = () => caches.match(e.request, { ignoreSearch: ours });
  e.respondWith(ours ? net().catch(async () => (await hit()) || (e.request.mode === 'navigate' && await caches.match('./')) || Response.error()) : hit().then(r => r || net()));
});
