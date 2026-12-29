// Cloverwick LT offline shell. Change CACHE_VERSION whenever shell files change.
// Install is atomic; an update waits without changing the active game's assets.
const CACHE_PREFIX = 'crossroads-shell-';
const CACHE_VERSION = '2.0.0 RC1';
const CACHE = CACHE_PREFIX + CACHE_VERSION + '-streets-save1';
const FILES = ['./','./index.html','./manifest.webmanifest','./cloverwick-lt-v1.webmanifest','./apple-touch-icon.png','./assets/cloverwick-lt-v1-180.png','./assets/cloverwick-lt-v1-192.png','./assets/cloverwick-lt-v1-512.png','./assets/cloverwick-lt-v1-maskable-512.png','./crossroads-vanza.webmanifest','./assets/crossroads-vanza-180.png','./assets/crossroads-vanza-192.png','./assets/crossroads-vanza-512.png','./assets/crossroads-vanza-maskable-512.png','./privacy.html','./iphone-test.html','./install.html','./assets/cloverwick-portrait.webp','./assets/cloverwick-park.webp','./assets/cloverwick-tools.webp','./assets/cloverwick-rc1.css','./assets/vanz-a-logo.webp','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-maskable-512.png','./assets/apple-touch-icon.png','./assets/three-0.160.1.min.js','./assets/THREE-LICENSE.txt'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_SAVED_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  // QA launches should fetch the latest shell rather than a player's offline cached copy.
  if (url.searchParams.get('adTest') === '1' || url.pathname.endsWith('/ad-test.html')) return;
  const relative = url.href.slice(self.registration.scope.length).split(/[?#]/)[0];
  const path = relative === '' ? './' : './' + relative;
  if (!FILES.includes(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(new URL(path, self.registration.scope));
    // An older iPhone shortcut can launch here before redirecting to the game.
    // Prefer current install instructions online and keep that redirect available offline.
    if (path === './install.html' && cached) {
      try { const live = await fetch(req); if (live.ok) return live; } catch {}
      return cached;
    }
    return cached || fetch(req);
  })());
});
