const CACHE_PREFIX = "zonda-";
const CACHE_VERSION = "v1";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const TILES_CACHE = `${CACHE_PREFIX}tiles-${CACHE_VERSION}`;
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
                key !== TILES_CACHE,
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

function staleWhileRevalidate(event, request) {
  const cachePromise = caches.open(TILES_CACHE);
  const networkPromise = cachePromise.then(async (cache) => {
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
  });

  event.respondWith(
    cachePromise.then(async (cache) => {
      const cached = await cache.match(request);
      if (!cached) return networkPromise;
      event.waitUntil(networkPromise.then(() => undefined).catch(() => undefined));
      return cached;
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

  // Never cache other /api/ responses (including JSON with credentials).
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
  }
});
