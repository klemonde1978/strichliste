// Service Worker: alle App-Dateien cachen, offline aus dem Cache liefern.
const CACHE = 'strichliste-v3';
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './fonts/inter-latin.woff2', './fonts/spacegrotesk-latin.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  './src/app.js', './src/drinks.js', './src/stats.js', './src/store.js',
  './src/ui/actions.js', './src/ui/dom.js', './src/ui/icons.js', './src/ui/today.js', './src/ui/picker.js', './src/ui/styles.js',
  './src/ui/history.js', './src/ui/year.js', './src/ui/settings.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('strichliste-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
