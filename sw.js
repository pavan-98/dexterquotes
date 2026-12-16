// Offline support: precache the app shell, then serve same-origin requests
// stale-while-revalidate so new quotes show up on the next visit.
// Bump VERSION when you change the precache list.
const VERSION = 'v2-2026-12';
const CACHE = `dexterquotes-${VERSION}`;
const SHELL = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'data/quotes.json',
  'icons/icon.svg',
  'icons/spatter.svg',
  'favicon.ico',
  'manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dexterquotes-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    const network = fetch(request)
      .then((res) => { if (res.ok) cache.put(request, res.clone()); return res; })
      .catch(() => cached ?? Response.error());
    if (cached) { event.waitUntil(network); return cached; }
    return network;
  })());
});
