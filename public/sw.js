/* AV's Wedding service worker.
 *
 * Strategy
 *  - App shell (HTML/JS/CSS/fonts/icons) is cached so the app can open and show an offline notice.
 *  - Supabase / any cross-origin request is NEVER cached or intercepted: wedding data, auth
 *    tokens and signed file URLs always come live from the network, so financial figures are never
 *    served stale and nothing private can leak to another user of the same device.
 *  - Navigations are network-first, falling back to the cached shell and then offline.html.
 *  - Hashed /assets/* files are cache-first (they are immutable); everything else is
 *    stale-while-revalidate.
 *  Bump VERSION to force clients to drop old caches.
 */
const VERSION = 'v1'
const SHELL = `avw-shell-${VERSION}`
const ASSETS = `avw-assets-${VERSION}`
const SHELL_URLS = ['/', '/index.html', '/offline.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_URLS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, ASSETS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => { if (event.data === 'SKIP_WAITING') self.skipWaiting() })

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return // let the browser handle it (API, auth, storage)

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(SHELL).then((c) => c.put('/index.html', copy)); return res })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/offline.html'))),
    )
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)) }
        return res
      })),
    )
    return
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)) } return res }).catch(() => hit)
      return hit || net
    }),
  )
})
