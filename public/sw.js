const CACHE_NAME = 'tournycalc-pwa-v9';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './pwa-maskable-192x192.png',
  './pwa-maskable-512x512.png',
];

const NETWORK_ONLY_HOST_RE =
  /(?:^|\.)(?:firestore\.googleapis\.com|firebaseio\.com|firebasedatabase\.app|firebaseapp\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|googleapis\.com|gstatic\.com|discord\.com|discordapp\.com|cdn\.discordapp\.com)$/i;

function isLiveOrApiRequest(request, url) {
  // Always fetch Firebase/Firestore/Auth/external API traffic directly from network
  if (NETWORK_ONLY_HOST_RE.test(url.hostname)) return true;
  if (url.origin !== self.location.origin) return true;
  if (
    url.pathname.includes('/api/') ||
    url.pathname.includes('/__/firebase/') ||
    url.pathname.includes('/__/auth/') ||
    url.pathname.endsWith('/auth-callback.html')
  ) {
    return true;
  }
  // Never serve stale cached responses for live tournament/overlay query routes
  if (
    request.mode === 'navigate' &&
    (url.searchParams.has('overlay') ||
      url.searchParams.has('tourney') ||
      url.searchParams.has('live'))
  ) {
    return true;
  }
  return false;
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload', credentials: 'same-origin' }))
            .then((res) => {
              if (res && res.ok && !res.redirected && res.type === 'basic') {
                return cache.put(url, res);
              }
              return undefined;
            })
            .catch(() => undefined)
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Network-Only: Firebase, Firestore, APIs, external origins, and live overlay routes
  if (isLiveOrApiRequest(request, url)) return;

  // Skip Vite dev-server internals
  if (
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh') ||
    url.pathname.includes('/node_modules/')
  ) {
    return;
  }

  const shouldCacheOnline = !url.pathname.includes('/src/');
  const fetchReq =
    request.mode === 'navigate'
      ? new Request(request.url, {
          cache: 'no-store',
          credentials: 'same-origin',
        })
      : request;

  event.respondWith(
    fetch(fetchReq)
      .then((networkResponse) => {
        if (
          shouldCacheOnline &&
          networkResponse &&
          networkResponse.ok &&
          !networkResponse.redirected &&
          networkResponse.type === 'basic'
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone).catch(() => undefined);
          });
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches
              .match('./index.html')
              .then((indexRes) => indexRes || caches.match('./'));
          }
          return Response.error();
        })
      )
  );
});
