// Next Step service worker.
// - Pages (HTML): network first, so a new deploy is picked up on the next load.
// - /assets/* files have content hashes in their names, so they are cached forever.
// - Other same-origin files (icons, manifest): served from cache, refreshed in the background.
// - /api/* is never cached.
const CACHE = 'next-step-shell-v3';
const SHELL = ['/', '/manifest.webmanifest', '/favicon.png', '/next-step-logo.webp', '/next-step-logo-header.webp', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', '/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const putInCache = (req, res) => {
  if (res && res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  // HTML pages: always try the network first.
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => putInCache('/', res))
        .catch(() => caches.match('/').then(hit => hit || Response.error()))
    );
    return;
  }

  // Hashed build files never change, so the cached copy is always right.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => putInCache(req, res))));
    return;
  }

  // Everything else: serve cached copy, refresh it in the background.
  e.respondWith(
    caches.match(req).then(hit => {
      const network = fetch(req).then(res => putInCache(req, res)).catch(() => hit);
      return hit || network;
    })
  );
});
