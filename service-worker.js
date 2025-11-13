// Basic service worker for offline support and faster loads
const CACHE_NAME = 'speakup-cache-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/css/styles.css',
  './assets/logo.svg',
  './assets/favicon.svg',
  // App entry
  './js/app.js',
  // Utils
  './js/utils/animations.js',
  './js/utils/navigation.js',
  './js/utils/storage.js',
  './js/utils/demoData.js',
  // Components
  './js/components/audioRecorder.js',
  './js/components/audioVisualizer.js',
  './js/components/toast.js',
  // Data
  './js/data/tasksData.js',
  // Views
  './js/views/tasksView.js',
  './js/views/practiceView.js',
  './js/views/habitsView.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve())))
    ).then(() => self.clients.claim())
  );
});

// Stale-while-revalidate strategy for same-origin requests
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Handle navigation requests by returning the cached shell
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => cached || fetch(req))
    );
    return;
  }

  // Only cache same-origin GET requests
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      const networkFetch = fetch(req)
        .then((res) => {
          // Put a clone in cache if OK
          if (res && res.status === 200 && res.type === 'basic') {
            cache.put(req, res.clone());
          }
          return res;
        })
        .catch(() => cached); // Fallback to cache when offline

      // Return cached immediately if present, else wait for network
      return cached || networkFetch;
    })
  );
});
