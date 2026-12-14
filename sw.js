// Offline support: cache the app's own files, serve them when there's no connection.
const CACHE = 'binwise-v3';
const FILES = [
  './', 'index.html', 'css/style.css?v=2', 'manifest.webmanifest', 'icons/icon.svg',
  'js/app.js?v=2', 'js/bins.js?v=2', 'js/items.js?v=2', 'js/search.js?v=2', 'js/quiz.js?v=2', 'js/tracker.js?v=2', 'fonts/inter.woff2', 'fonts/jakarta.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first, so updates show up right away; fall back to the cache offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
