/* IBI Calendar v1.0 — service worker. Makes the app installable and fully usable offline.
 * Network-first for this site's own files (the live version online; the cache only when offline).
 * Google Fonts are cached after first use so Tamil text still looks right offline. Bump CACHE with every release. */
const CACHE = 'ibi-calendar-v1-0';
const PREFIX = 'ibi-calendar-';
const FONTS = 'ibi-calendar-fonts';
const SHELL = ['./', 'index.html', 'app.css?v=1.0', 'js/app.js?v=1.0', 'js/engine.js?v=1.0', 'js/i18n.js?v=1.0', 'lib/astronomy.js', 'ibi-share.js?v=1.0', 'manifest.json', 'icons/icon-192.png', 'icons/favicon-64.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).catch(() => {})); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FONTS && k.startsWith(PREFIX)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }))).catch(() => caches.match(req)));
    return;
  }
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    if (res && res.status === 200 && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((r) => r || (req.mode === 'navigate' ? caches.match('./') : undefined)).then((r) => r || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }))));
});
