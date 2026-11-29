'use strict';
// Include scope: Pages applications on the same origin must not share caches.
const PREFIX = `in-the-bank:${self.registration.scope}:`;
const CACHE = `${PREFIX}v0.1.1`;
const ASSETS = ['./', './index.html', './style.css', './data.js', './engine.js', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const shellURLs = new Set(ASSETS.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  // Serve one coherent shell version until the user accepts a waiting update.
  // Only the explicit public shell is cached; never cache private/API responses.
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(request)) || fetch(request).catch(() => cache.match(new URL('./index.html', self.registration.scope)))
    ));
  } else if (shellURLs.has(url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(request)) || fetch(request)));
  }
});
