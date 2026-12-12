const CACHE_NAME = 'kisanconnect-shell-v2'
const DATA_CACHE = 'kisanconnect-public-data-v2'

const PUBLIC_CACHEABLE_API = [
  '/api/v1/products/categories',
  '/api/v1/products/catalogue',
  '/api/v1/products',
  '/api/v1/mandi/prices',
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['./', './favicon.svg', './manifest.webmanifest']).catch(() => {}))
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== DATA_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Never cache authenticated user endpoints, orders, receipts, or admin data
  if (url.pathname.includes('/api/')) {
    const isPublicCatalog = PUBLIC_CACHEABLE_API.some((prefix) => url.pathname.endsWith(prefix) || url.pathname.includes('/api/v1/products'))
    const hasAuth = req.headers.get('Authorization')
    if (!isPublicCatalog || hasAuth) return

    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        try {
          const networkResp = await fetch(req)
          if (networkResp.ok) {
            cache.put(req, networkResp.clone())
          }
          return networkResp
        } catch {
          const cached = await cache.match(req)
          return cached || new Response(JSON.stringify({ offline: true, data: [] }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          })
        }
      })
    )
    return
  }

  // Static app shell & bundles: network first with cache fallback
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const networkResp = await fetch(req)
        if (networkResp.ok && (url.pathname.includes('/assets/') || url.pathname.endsWith('.svg') || url.pathname.endsWith('.webmanifest'))) {
          cache.put(req, networkResp.clone())
        }
        return networkResp
      } catch {
        const cached = await cache.match(req)
        if (cached) return cached
        if (req.mode === 'navigate') {
          const indexFallback = await cache.match('./')
          if (indexFallback) return indexFallback
        }
        return new Response('Offline', { status: 503 })
      }
    })
  )
})
