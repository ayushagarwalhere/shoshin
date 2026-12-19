/* Keeps Shoshin working without a connection. Pages and scripts come from the network first, so updates show at once.
   Files in /vendor/ never change (their folder names carry the version), so they come from the cache first. */
const CACHE = 'shoshin-v2';
const SHELL = ['/', '/forms.js', '/imaging.js', '/app.js', '/ambient.js', '/assets/shoshin-logo.svg', '/assets/pink-fluid-bg.jpg',
  '/vendor/cantoo-pdf-lib-2.11.1/pdf-lib.min.js', '/vendor/pdfjs-3.11.174/pdf.min.js', '/vendor/pdfjs-3.11.174/pdf.worker.min.js', '/vendor/heic-to-1.6.7/heic-to.js'];

self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name => name !== CACHE).map(name => caches.delete(name)))).then(() => self.clients.claim())));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname; // ?tool= and ?v= do not change the file
  const fromNetwork = async () => {
    const response = await fetch(event.request);
    if (response.status === 200) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(key, copy))) }
    return response;
  };
  event.respondWith((async () => {
    if (url.pathname.startsWith('/vendor/')) return await caches.match(key) || fromNetwork();
    try { return await fromNetwork() } catch (error) { const saved = await caches.match(key); if (saved) return saved; throw error }
  })());
});
