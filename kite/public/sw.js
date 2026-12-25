// Keeps the app itself on the device, so it opens with no connection. It never stores anything from /api.
const V = 'kite-12', FILES = ['/', '/app.css', '/app.js', '/art.js', '/boot.js', '/core.js', '/games.js', '/sound.js', '/sparks.js', '/store.js', '/icon-180.png', '/manifest.webmanifest'];
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // Network first, so a new version arrives as soon as there is a connection.
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && FILES.includes(u.pathname)) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
