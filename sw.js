/* Versioned app-shell cache. Bump VERSION when shipping; old caches are removed on activate. */
const VERSION = 'v2.2.3-sidebar-1';
const PREFIX = `studysprint-shell:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/logo.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './css/tailwind.css',
  './css/styles.css',
  './css/plus.css',
  './css/experience.css',
  './css/toolkit.css',
  './css/report.css',
  './css/navigation.css',
  './js/icons.js',
  './js/core.js',
  './js/plus-core.js',
  './js/reminder-core.js',
  './js/intelligence.js',
  './js/toolkit-core.js',
  './js/backup-core.js',
  './js/report-core.js',
  './js/theme-boot.js',
  './js/storage.js',
  './js/render.js',
  './js/plus.js',
  './js/reminders.js',
  './js/tour.js',
  './js/experience.js',
  './js/toolkit.js',
  './js/backup.js',
  './js/report.js',
  './js/pwa.js',
  './js/app.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // addAll commits the batch only if every request succeeds.
    const requests = SHELL.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' }));
    await cache.addAll(requests);
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    for (const key of keys) {
      if (key === CACHE) continue;
      if (key.startsWith(PREFIX)) {
        await caches.delete(key);
      } else if (/^studysprint-v\d+\.\d+\.\d+$/.test(key)) {
        // Pre-hotfix versions used one name across scopes. Leave shared caches alone.
        const legacy = await caches.open(key);
        const entries = await legacy.keys();
        const index = new URL('index.html', self.registration.scope).href;
        const bootstrap = new URL('js/app.js', self.registration.scope).href;
        if (entries.some(r => r.url === index) && entries.some(r => r.url === bootstrap)
            && entries.every(r => shellUrls.has(r.url))) {
          await caches.delete(key);
        }
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const shellUrls = new Set(SHELL.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (!shellUrls.has(url.href)) return;
  event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.href)) || fetch(request)));
});
