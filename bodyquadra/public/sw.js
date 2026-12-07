// Cache simple : l'app reste utilisable hors connexion (sauf l'analyse photo).
const CACHE = 'bodyquadra-v1'
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/index.html']))) })
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.pathname.startsWith('/api/')) return
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && (u.origin === location.origin || u.host.includes('fonts.g'))) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)) }
    return r
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/index.html'))))
})
