const CACHE_NAME = 'pantheon-party-pwa-v3';

const VIDEO_EXT_RE = /\.(webm|mp4|mov|m4v)(\?|$)/i;
const MANIFEST_OR_JSON_RE = /\.(json|webmanifest)$/i;
const HASHED_ASSET_RE = /\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(js|css|woff2?|png|webp|svg)$/;
const STATIC_ASSET_RE = /\.(webp|png|jpe?g|svg|ico|mp3|ogg|wav|woff2?|css|js)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function shouldBypass(request, url) {
  // Never intercept non-GET requests (POST/PUT/etc.)
  if (request.method !== 'GET') return true;
  // Only handle http(s) same-origin requests — leave cross-origin (OAuth, Workers, Fonts, APIs) untouched
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  if (url.origin !== self.location.origin) return true;
  // Never intercept Range requests (streaming audio/video)
  if (request.headers.has('range')) return true;
  // Never intercept video files (.webm / .mp4)
  if (request.destination === 'video' || VIDEO_EXT_RE.test(url.pathname)) return true;
  // Never intercept WebSocket / Socket.IO / realtime endpoints
  if (
    request.headers.get('upgrade') ||
    url.pathname.includes('/socket.io/') ||
    url.pathname.includes('/ws')
  ) {
    return true;
  }
  return false;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.status === 200) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.status === 200) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => cached);

  return cached || networkPromise;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypass(request, url)) return;

  // Network-First for HTML navigations and JSON / manifest files
  if (
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    MANIFEST_OR_JSON_RE.test(url.pathname)
  ) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Cache-First for immutable Vite hashed build bundles
  if (HASHED_ASSET_RE.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Stale-While-Revalidate for same-origin icons, .webp sprites/emotes, .mp3 voices, and other static assets
  if (STATIC_ASSET_RE.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
