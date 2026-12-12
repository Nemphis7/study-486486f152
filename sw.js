/* offline cache: everything the app needs is stored on first open; a new VERSION ships an update */
const VERSION = 'cfa-be932beaf7';
const FILES = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "src/app.js", "src/generators.js", "src/lectures.js", "src/plan.js", "src/q-der-alt-pm.js", "src/q-econ-cf.js", "src/q-equity.js", "src/q-ethics.js", "src/q-fi.js", "src/q-fsa.js", "src/q-quant.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
