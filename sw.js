/* offline cache: everything the app needs is stored on first open; a new VERSION ships an update */
const VERSION = 'cfa-1f93156c40';
const FILES = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "src/app.js", "src/fflate.js", "src/generators.js", "src/lectures.js", "src/libstore.js", "src/plan.js", "src/q-der-alt-pm.js", "src/q-econ-cf.js", "src/q-equity.js", "src/q-ethics.js", "src/q-fi.js", "src/q-fsa.js", "src/q-quant.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const BASE = new URL('./', self.registration.scope).pathname;
function libFile(key) {
  return new Promise(res => {
    const r = indexedDB.open('cfa-library', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta'); };
    r.onerror = () => res(null);
    r.onsuccess = () => { try { const g = r.result.transaction('files').objectStore('files').get(key); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); } catch (e) { res(null); } };
  });
}
const BAR = '<div id="cfa-bar" style="position:fixed;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483647;display:flex;gap:8px;font:600 15px system-ui,sans-serif">' +
  '<a href="javascript:history.back()" style="background:#fff;color:#1f5fbf;border:1px solid #1f5fbf;border-radius:22px;padding:10px 16px;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.2)">&#8592; Back</a>' +
  '<a href="' + BASE + '" style="background:#1f5fbf;color:#fff;border-radius:22px;padding:10px 16px;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.2)">Study app</a></div>';
async function serveLib(path) {
  const key = decodeURIComponent(path.slice(BASE.length));
  const rec = await libFile(key);
  if (!rec) {
    if (key.startsWith('lib/_data/')) return new Response('', { headers: { 'Content-Type': 'text/javascript' } });
    return new Response('<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:17px system-ui;padding:24px"><h2>Not on this iPad</h2><p>This file is not in your Library pack (large Python course files are left out to save space), or the Library has not been added yet.</p>' + BAR, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  if (rec.type.startsWith('text/html')) {
    let h = await rec.blob.text();
    if (!/name=.viewport/i.test(h)) h = h.replace(/<head[^>]*>/i, m => m + '<meta name="viewport" content="width=device-width, initial-scale=1">');
    h = /<\/body>/i.test(h) ? h.replace(/<\/body>/i, BAR + '</body>') : h + BAR;
    return new Response(h, { headers: { 'Content-Type': rec.type } });
  }
  return new Response(rec.blob, { headers: { 'Content-Type': rec.type } });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin && u.pathname.startsWith(BASE + 'lib/')) { e.respondWith(serveLib(u.pathname)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
