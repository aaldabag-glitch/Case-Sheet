// Halat (halat.com) Resilient Network-First Service Worker (v3)
// Guarantees clean branded Offline Screen when disconnected — never shows broken UI or ERR_FAILED
const CACHE_NAME = 'halat-shell-v4';
const OFFLINE_URL = '/e-dental-casesheet/offline.html';
const PRECACHE_URLS = [
  OFFLINE_URL,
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
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) return;
  // Live connection probes must always hit the real network (never served from cache)
  if (url.searchParams.has('__ping')) return;

  // Navigation requests: live network (4s timeout) -> clean branded offline.html page!
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetchWithTimeout(req, 4000)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Static same-origin assets (icons/CSS/JS): network-first with cache fallback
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
