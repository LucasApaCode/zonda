const CACHE_PREFIX = "zonda-";
const CACHE_VERSION = "v1";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const TILES_CACHE = `${CACHE_PREFIX}tiles-${CACHE_VERSION}`;
const ASSETS_CACHE = `${CACHE_PREFIX}assets-${CACHE_VERSION}`;
const APP_SHELL = ["/", "/pronostico", "/mapa", "/alertas", "/offline"];
const MAX_TILE_ENTRIES = 80;

function extractStaticAssetUrls(html) {
  const urls = new Set();
  const re = /\/_next\/static\/[^"'\\\s)]+/g;
  let match;
  while ((match = re.exec(html)) !== null) {
    urls.add(match[0]);
  }
  return Array.from(urls);
}

// Precarga en el install los chunks JS/CSS que referencian las rutas
// precacheadas, para que un offline inmediato tras instalar el service worker
// no sirva HTML sin sus assets de hidratación.
async function precacheStaticAssets() {
  const assetsCache = await caches.open(ASSETS_CACHE);
  const cachedPaths = new Set(
    (await assetsCache.keys()).map((request) => new URL(request.url).pathname),
  );
  const urls = new Set();

  await Promise.all(
    APP_SHELL.map(async (route) => {
      try {
        const response = await fetch(route);
        if (!response.ok) return;
        const html = await response.text();
        for (const url of extractStaticAssetUrls(html)) urls.add(url);
      } catch {
        // Una ruta que no responde durante la instalación se reintenta luego.
      }
    }),
  );

  await Promise.all(
    Array.from(urls)
      .filter((url) => !cachedPaths.has(url))
      .map(async (url) => {
        try {
          const response = await fetch(url);
          if (response.ok) await assetsCache.put(url, response);
        } catch {
          // El handler de fetch reintenta el cacheo al usarla.
        }
      }),
  );
}

// Cada ruta se precachea de forma independiente: una ruta que falla durante la
// instalación se omite para no abortar el worker completo.
async function precacheShellRoutes(cache) {
  await Promise.all(
    APP_SHELL.map(async (route) => {
      try {
        const response = await fetch(route);
        if (response.ok) await cache.put(route, response);
      } catch {
        // La ruta se reintenta al navegar; las demás quedan cacheadas.
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await precacheShellRoutes(cache);
      try {
        await precacheStaticAssets();
      } catch {
        // El precacheo de assets es best-effort y nunca bloquea el install.
      }
      await self.skipWaiting();
    })(),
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

async function putTile(cache, request, response) {
  await cache.put(request, response);
  const keys = await cache.keys();
  const excess = keys.length - MAX_TILE_ENTRIES;
  if (excess > 0) {
    await Promise.all(
      keys.slice(0, excess).map((key) => cache.delete(key)),
    );
  }
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        await cache.put(request, response.clone());
      } catch {
        // La escritura en caché no debe descartar una respuesta válida.
      }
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
      try {
        await cache.put(request, response.clone());
      } catch {
        // La escritura en caché no debe descartar una respuesta válida.
      }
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
        try {
          await putTile(cache, request, response.clone());
        } catch {
          // La escritura en caché no debe descartar una respuesta válida.
        }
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
