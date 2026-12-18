/* NIRNA service worker. See docs/pwa.md.
 *
 * - Pages always come from the network, so news, notices and emergency alerts are never stale.
 *   With no connection, the offline page (/offline.html, words from Site Settings) shows instead.
 * - The Important phone numbers page (/kn/contacts, /en/contacts) is the exception: a copy is kept
 *   each time it loads, and shown when there's no connection, so the numbers work offline.
 * - Build files (`/_next/static/…`, named by content hash) are kept after first use.
 * - Images and app icons are shown from the cache and refreshed in the background.
 * - Admin, API, preview, sign-in and resident pages, page data for in-site navigation, anything
 *   that isn't a GET and other sites are left alone.
 * - A new version waits until the visitor taps "Update" (the page posts SKIP_WAITING).
 *
 * Bump VERSION when these rules change; old caches are deleted when the new worker takes over.
 * The offline page is saved when the worker installs, so its words update with the next VERSION.
 */
const VERSION = 'v3'
const PREFIX = 'nirna-'
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`
const STATIC_CACHE = `${PREFIX}static-${VERSION}`
const IMAGE_CACHE = `${PREFIX}images-${VERSION}`
const PAGES_CACHE = `${PREFIX}pages-${VERSION}`
const OFFLINE_URL = '/offline.html'
const SHELL = [OFFLINE_URL, '/icons/icon-192.png']
const MAX_STATIC = 250
const MAX_IMAGES = 120

/** Never handled: admin, API, preview routes (/next/…), and private pages in either language. */
const BYPASS =
  /^\/(admin|api|next)(\/|$)|^\/(kn|en)\/(resident|login|register|forgot-password|reset-password|confirm-email|verify-email)(\/|$)/

/** Pages kept for offline use: the phone numbers and the Village Calendar, in both languages. */
const OFFLINE_PAGES = /^\/(kn|en)\/(contacts|calendar)\/?$/

/** How a request is handled: 'page', 'static', 'image' or null (straight to the network). */
function strategyFor(request, url) {
  if (request.method !== 'GET' || url.origin !== self.location.origin) return null
  if (BYPASS.test(url.pathname)) return null
  // Page data for in-site navigation: always fresh.
  if (request.headers.get('RSC') || url.searchParams.has('_rsc')) return null
  if (request.mode === 'navigate') return OFFLINE_PAGES.test(url.pathname) ? 'saved-page' : 'page'
  if (url.pathname.startsWith('/_next/static/')) return 'static'
  if (url.pathname.startsWith('/_next/image') || url.pathname.startsWith('/icons/')) return 'image'
  return null
}

/** Keeps a cache to `max` entries, dropping the oldest. */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i])
}

async function cacheFirst(request, cacheName, max) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) {
    await cache.put(request, response.clone())
    void trim(cacheName, max)
  }
  return response
}

async function staleWhileRevalidate(event, cacheName, max) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(event.request)
  const refresh = fetch(event.request)
    .then(async (response) => {
      if (response.ok) {
        await cache.put(event.request, response.clone())
        void trim(cacheName, max)
      }
      return response
    })
    .catch(() => undefined)
  if (hit) {
    event.waitUntil(refresh)
    return hit
  }
  // Offline and not cached here: any cache (the shell holds the app icon), else an error.
  return (await refresh) || (await caches.match(event.request)) || Response.error()
}

async function networkWithOfflineFallback(event) {
  try {
    const preloaded = await event.preloadResponse
    if (preloaded) return preloaded
    return await fetch(event.request)
  } catch {
    return (await caches.match(OFFLINE_URL)) || Response.error()
  }
}

/** Network first; every good answer is saved, and the saved copy is used when offline. */
async function networkThenSaved(event) {
  const cache = await caches.open(PAGES_CACHE)
  const key = new URL(event.request.url).pathname.replace(/\/$/, '')
  try {
    const preloaded = await event.preloadResponse
    const response = preloaded || (await fetch(event.request))
    if (response.ok) await cache.put(key, response.clone())
    return response
  } catch {
    return (await cache.match(key)) || (await caches.match(OFFLINE_URL)) || Response.error()
  }
}

self.addEventListener('install', (event) => {
  // No skipWaiting here: a new version waits for the visitor's "Update" (see the message handler).
  // The very first install has no older worker to wait for, so it takes over straight away.
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)))
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const current = [SHELL_CACHE, STATIC_CACHE, IMAGE_CACHE, PAGES_CACHE]
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && !current.includes(name)) await caches.delete(name)
      }
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  const strategy = strategyFor(event.request, url)
  if (strategy === 'page') event.respondWith(networkWithOfflineFallback(event))
  else if (strategy === 'saved-page') event.respondWith(networkThenSaved(event))
  else if (strategy === 'static') event.respondWith(cacheFirst(event.request, STATIC_CACHE, MAX_STATIC))
  else if (strategy === 'image') event.respondWith(staleWhileRevalidate(event, IMAGE_CACHE, MAX_IMAGES))
})
