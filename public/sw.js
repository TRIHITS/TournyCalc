const CACHE_NAME = 'tournycalc-pwa-v5';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
];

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

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;
  if (url.pathname.endsWith('/auth-callback.html')) return;
  if (
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh') ||
    url.pathname.includes('/node_modules/')
  ) {
    return;
  }

  const shouldCacheOnline = !url.pathname.includes('/src/');

  event.respondWith(
    fetch(request)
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
