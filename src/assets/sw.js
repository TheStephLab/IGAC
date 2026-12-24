/* Generated at build time — placeholders are replaced by src/build.js. */
const PREFIX = '__PREFIX__';
const CACHE = `${PREFIX}__VERSION__`;
const PRECACHE = __PRECACHE__;
const OPTIONAL = __OPTIONAL__;
const OFFLINE_FALLBACK = '__OFFLINE__';
// The private dashboard must never be cached, and its Cloudflare Access sign-in redirects must reach the network untouched.
const PRIVATE = new URL('stats', self.registration.scope).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await cache.addAll(PRECACHE);
        // Logos and the display font make offline pages look right, but are not worth it on a metered connection.
        if (!self.navigator.connection?.saveData) await cache.addAll(OPTIONAL).catch(() => {});
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // Only touch our own caches: project sites on the same origin share Cache Storage.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const remember = (event, request, response) => {
  if (response.ok && response.type === 'basic') {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === PRIVATE || url.pathname.startsWith(`${PRIVATE}/`)) return;

  if (request.mode === 'navigate') {
    // Network-first keeps offers fresh; the cache makes the site work offline.
    event.respondWith(
      fetch(request)
        .then((response) => remember(event, request, response))
        .catch(async () => (await caches.match(request, { ignoreSearch: true })) || caches.match(OFFLINE_FALLBACK)),
    );
    return;
  }

  event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((response) => remember(event, request, response))));
});
