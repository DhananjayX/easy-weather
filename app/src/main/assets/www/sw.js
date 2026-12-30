// Keeps a full copy of the app on the phone so it opens instantly and offline.
// Publishing replaces __VERSION__, which makes phones fetch the new copy as one complete set.
const CACHE = 'easy-weather-__VERSION__';
const FILES = ['./', 'style.css', 'app.js', 'weather.js', 'install.js', 'share.js', 'trend.js', 'calendar.js', 'world.js', 'globe.js', 'logos/whatsapp.svg', 'logos/gmail.svg', 'logos/facebook.svg', 'privacy.html', 'privacy.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('easy-weather-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

// Only the app's own files come from the copy. Forecasts always go to the network.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(event.request, { ignoreSearch: true })
      ?? (event.request.mode === 'navigate' ? await cache.match('./') : undefined);
    return hit ?? fetch(event.request);
  })());
});
