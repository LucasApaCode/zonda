const CACHE_PREFIX = "zonda-";
const CACHE_VERSION = "v1";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const TILES_CACHE = `${CACHE_PREFIX}tiles-${CACHE_VERSION}`;
const ASSETS_CACHE = `${CACHE_PREFIX}assets-${CACHE_VERSION}`;
const APP_SHELL = ["/", "/pronostico", "/mapa", "/alertas", "/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(CACHE_PREFIX) &&
                key !== SHELL_CACHE &&
                key !== TILES_CACHE &&
                key !== ASSETS_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isImageResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  return contentType.toLowerCase().startsWith("image/");
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached =
      (await cache.match(request)) ||
      (await cache.match(request, { ignoreSearch: true }));
    if (cached) return cached;
    const offline = await cache.match("/offline");
    return offline || Response.error();
  }
}

async function cacheFirstStatic(request) {
  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

function staleWhileRevalidate(event, request) {
  const networkPromise = (async () => {
    const cache = await caches.open(TILES_CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && isImageResponse(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await cache.match(request);
      return cached || Response.error();
    }
  })();

  // waitUntil se invoca de forma sincrónica durante el dispatch del evento;
  // hacerlo dentro de un callback async provoca InvalidStateError.
  event.waitUntil(
    networkPromise.then(() => undefined).catch(() => undefined),
  );

  event.respondWith(
    caches.open(TILES_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      return cached || networkPromise;
    }),
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/tiles/")) {
    staleWhileRevalidate(event, request);
    return;
  }

  // Assets del build de Next: cache-first para que las rutas cacheadas
  // puedan hidratar y renderizar sin red.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirstStatic(request));
    return;
  }

  // Never cache other /api/ responses (including JSON with credentials).
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
  }
});
