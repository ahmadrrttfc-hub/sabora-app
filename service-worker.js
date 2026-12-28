/* حصة — service worker: يخزن هيكل التطبيق فقط (HTML/CSS/JS/أيقونات).
   لا يخزن أبدًا أي طلب لقاعدة البيانات أو تسجيل الدخول. */
const VER = 'hessa-shell-v20261228-2';
const SHELL = ['./', './index.html', './style.css', './theme.css', './light.css', './config.js', './common.js',
  './settings.js', './settings.html', './board.html', './teacher-board.html', './video-sources.js', './logo-icon.svg', './logo-lockup-glow.svg',
  './logo-lockup-glow-light.svg', './favicon-512.png',
  './icon-192.png', './icon-512.png', './manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VER);
    await Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VER).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch (_) { return; }
  // أي طلب خارج الموقع (Supabase / CDN / خطوط) يروح للشبكة مباشرة — مش بيتخزن
  if (u.origin !== self.location.origin) return;
  if (u.pathname.indexOf('/rest/v1/') > -1 || u.pathname.indexOf('/auth/v1/') > -1 ||
      u.pathname.indexOf('/storage/v1/') > -1 || u.pathname.indexOf('/realtime/') > -1) return;

  // الشبكة الأول (عشان أي تحديث يوصل فورًا)، والكاش بديل بس لو النت قطع
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res && res.status === 200 && res.type === 'basic') {
        const cp = res.clone();
        caches.open(VER).then(c => c.put(req, cp)).catch(() => {});
      }
      return res;
    } catch (_) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const idx = await caches.match('./index.html', { ignoreSearch: true });
        if (idx) return idx;
      }
      throw _;
    }
  })());
});
