const CACHE_NAME = 'relaxax-pwa-v5.0.0';
const PRECACHE_ASSETS = [
  '/offline.html',
  '/favicon.svg',
  '/favicon-96.png',
  '/images/logo-192.png',
  '/images/logo-512.png',
  '/videos/hero_walkthrough_poster.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Strictly ignore cross-origin requests (Google Fonts, CDNs, etc.)
  if (url.origin !== self.location.origin) return;

  // Never intercept API calls or video/range media (prevents Safari/Range scrubbing bugs!)
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/videos/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@vite') ||
    /\.(mp4|webm|mov|m4v)$/i.test(url.pathname) ||
    request.headers.has('range')
  ) {
    return;
  }

  // Navigation requests: Network-first with clean offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const offline = await caches.match('/offline.html');
        return offline || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }),
    );
    return;
  }

  // Static same-origin assets: Stale-while-revalidate (never resolves undefined)
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return resp;
        })
        .catch(() => cached || new Response('', { status: 504 }));

      return cached || networkFetch;
    }),
  );
});
