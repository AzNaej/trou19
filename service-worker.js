/*
 * Mode hors ligne : tous les fichiers sont mis en cache à l'installation,
 * puis servis depuis le cache, avec ou sans réseau.
 *
 * À CHAQUE MISE EN LIGNE : augmenter VERSION. C'est ce changement qui déclenche
 * la mise à jour sur les téléphones où l'app est déjà installée.
 */
const VERSION = '1.0.0';
const PREFIX = 'trou19-';
const CACHE = PREFIX + VERSION;

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/format.js',
  './js/model.js',
  './js/pwa.js',
  './js/share.js',
  './js/store.js',
  './js/engine/index.js',
  './js/engine/nassau.js',
  './js/engine/round.js',
  './js/engine/settle.js',
  './js/engine/skins.js',
  './js/engine/stableford.js',
  './js/engine/text.js',
  './js/engine/wolf.js',
  './js/ui/board.js',
  './js/ui/core.js',
  './js/ui/dom.js',
  './js/ui/history.js',
  './js/ui/holes.js',
  './js/ui/home.js',
  './js/ui/install.js',
  './js/ui/parts.js',
  './js/ui/play.js',
  './js/ui/rules.js',
  './js/ui/settings.js',
  './js/ui/setup.js',
];

self.addEventListener('install', (event) => {
  /* « reload » contourne le cache HTTP : on installe toujours les fichiers du serveur. */
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'VERSION') event.ports[0]?.postMessage(VERSION);
});

const root = new URL('./', self.location).pathname;

async function respond(request, url) {
  const cache = await caches.open(CACHE);
  const isApp = request.mode === 'navigate' && (url.pathname === root || url.pathname === `${root}index.html`);
  const hit = isApp ? await cache.match('./index.html') : await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode === 'navigate') {
      const page = await cache.match('./index.html');
      if (page) return page;
    }
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(respond(request, url));
});
