/* Lead-Cockpit · Offline-Speicher für die App-Dateien */
const V = 'lc-1.6.0';
const FILES = ['./', 'index.html', 'app.css', 'parse.js', 'trello.js', 'gcal.js', 'model.js', 'templates.js', 'app.js', 'views.js', 'ui.js', 'v11.js', 'v12.js', 'v13.js', 'v15.js', 'v16.js', 'v11.css', 'v15.css', 'v16.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Trello und Google immer live
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});
