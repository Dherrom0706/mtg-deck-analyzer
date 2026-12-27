/* Service worker: red primero para el HTML (para que cada despliegue se vea
   al recargar) y caché para los assets con hash, que son inmutables.
   Las llamadas a Scryfall y al proxy van siempre a red. */
const CACHE = 'mtg-analyzer-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  const isNavigation =
    event.request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html';

  if (isNavigation) {
    // Red primero: el index.html nuevo apunta a los assets del último
    // despliegue. La caché solo entra si no hay conexión.
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // Assets con hash y resto de estáticos: caché primero, y solo se cachean
  // respuestas correctas (nunca el HTML de fallback para un .js/.css).
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ??
        fetch(event.request).then((response) => {
          const type = response.headers.get('content-type') ?? '';
          if (response.ok && !type.includes('text/html')) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        }),
    ),
  );
});
