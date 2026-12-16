// ZaNiheza offline shell. HTML is network-first so deploys never serve
// stale/unstyled pages; hashed assets cache-first; versioned cleanup.
const VERSION = 'zn-offline-v1';
const SHELL = VERSION + '-shell';
const ASSETS = VERSION + '-assets';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/'])).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase/API/maps untouched
  if (url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(SHELL).then((c) => c.put('/', copy)).catch(() => {});
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match('/')) || Response.error()));
    return;
  }
  const cacheFirst = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/media/') || /\.(?:png|jpe?g|webp|svg|woff2?)$/.test(url.pathname);
  if (cacheFirst) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    })));
    return;
  }
  e.respondWith(fetch(req).catch(() => caches.match(req)));
});
