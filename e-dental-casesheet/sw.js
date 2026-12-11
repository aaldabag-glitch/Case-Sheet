// Emtihanati Resilient Network-First Service Worker (v2)
// Guarantees instant app boot on phones & desktop:
// - Never intercepts API or cross-origin requests
// - 3.5s network timeout fallback to cached app shell (never hangs on splash or throws ERR_FAILED)
const CACHE_NAME = 'emtihanati-shell-v2';
const PRECACHE_URLS = [
  '/e-dental-casesheet/college-portal.html',
  '/e-dental-casesheet/index.html',
  '/e-dental-casesheet/assets/emtihanati-logo.png',
  '/e-dental-casesheet/assets/icon-192.png',
  '/e-dental-casesheet/assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SW_TIMEOUT')), ms);
    fetch(request).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept cross-origin CDN/API calls or backend Netlify functions
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) return;

  // Navigation requests (HTML pages): fast network with 3.5s timeout -> cached fallback
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetchWithTimeout(req, 3500)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match('/e-dental-casesheet/college-portal.html') || fetch(req))
        )
    );
    return;
  }

  // Static same-origin assets (CSS/JS/PNG): network-first with cache fallback
  event.respondWith(
    fetchWithTimeout(req, 5000)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || new Response('', { status: 504 })))
  );
});
