// Halat Zero-Stale-Cache Service Worker (v5)
// NEVER serves stale HTML/JS/CSS — always hits live network so Google Play & App Store apps get instant updates!
const CACHE_NAME = 'halat-shell-v5';
const OFFLINE_URL = '/e-dental-casesheet/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll([OFFLINE_URL]).catch(() => {}))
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

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/') || url.searchParams.has('__ping')) return;

  // Navigation requests: always fetch fresh from network (`cache: 'no-store'`), fallback to offline.html only if disconnected
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-store' })).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }
});
