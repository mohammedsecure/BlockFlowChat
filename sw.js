const CACHE_NAME = 'blockflow-cache-v1';
const FILES_TO_CACHE = [
  '/', '/index.html', '/styles.css', '/app.js', '/utils.js', '/manifest.json'
];

self.addEventListener('install', evt => {
  evt.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES_TO_CACHE)));
  self.skipWaiting();
});
self.addEventListener('activate', evt => {
  evt.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', evt => {
  if (evt.request.method !== 'GET') return;
  evt.respondWith(caches.match(evt.request).then(r => r || fetch(evt.request).catch(()=>caches.match('/index.html'))));
});