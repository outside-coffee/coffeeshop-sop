/* Only the app shell and static assets are cached. API responses are never cached. */
const CACHE = 'outside-caisse-shell-v1'
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('message', event => {
  if (event.data?.type !== 'CACHE_CAISSE') return
  event.waitUntil((async () => {
    try {
      const urls = event.data.urls.filter(value => {
        const url = new URL(value, self.location.origin)
        return url.origin === self.location.origin && url.pathname.startsWith('/static/')
      })
      const cache = await caches.open(CACHE)
      await cache.addAll(['/index.html', ...urls])
      event.ports[0]?.postMessage({ ok: true })
    } catch (_) { event.ports[0]?.postMessage({ ok: false }) }
  })())
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return
  if (event.request.mode === 'navigate' && ['/caisse', '/caisse/', '/caisse-test'].includes(url.pathname)) {
    event.respondWith(fetch(event.request).catch(async () => {
      const shell = await caches.match('/index.html', { cacheName: CACHE })
      return shell || new Response('Ouvrez d’abord la caisse avec une connexion internet.', { status: 503 })
    }))
  } else if (url.pathname.startsWith('/static/')) {
    event.respondWith(caches.match(event.request, { cacheName: CACHE }).then(cached => cached || fetch(event.request)))
  }
})
