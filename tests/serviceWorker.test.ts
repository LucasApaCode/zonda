import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://zonda.test";
const SHELL_CACHE = "zonda-shell-v1";
const TILES_CACHE = "zonda-tiles-v1";
const ASSETS_CACHE = "zonda-assets-v1";
const APP_SHELL = ["/", "/pronostico", "/mapa", "/alertas", "/offline"];
const MAX_TILES = 80;

interface FakeRequest {
  url: string;
  method: string;
  mode?: string;
}

type FetchImpl = (input: string | FakeRequest) => Promise<Response>;
type Listener = (event: unknown) => void;

class MemoryCache {
  private readonly entries = new Map<
    string,
    { request: FakeRequest; response: Response }
  >();

  constructor(private readonly fetchFn: FetchImpl) {}

  private toUrl(request: string | FakeRequest): URL {
    return new URL(typeof request === "string" ? request : request.url, ORIGIN);
  }

  private keyFor(request: string | FakeRequest, ignoreSearch = false): string {
    const url = this.toUrl(request);
    if (ignoreSearch) url.search = "";
    return url.toString();
  }

  async add(request: string | FakeRequest): Promise<void> {
    const response = await this.fetchFn(request);
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    await this.put(request, response);
  }

  async addAll(requests: Array<string | FakeRequest>): Promise<void> {
    await Promise.all(requests.map((request) => this.add(request)));
  }

  async keys(): Promise<FakeRequest[]> {
    return Array.from(this.entries.values(), (entry) => entry.request);
  }

  async match(
    request: string | FakeRequest,
    options?: { ignoreSearch?: boolean },
  ): Promise<Response | undefined> {
    if (options?.ignoreSearch) {
      const target = this.keyFor(request, true);
      for (const [key, entry] of this.entries) {
        const stored = new URL(key);
        stored.search = "";
        if (stored.toString() === target) return entry.response.clone();
      }
      return undefined;
    }

    const entry = this.entries.get(this.keyFor(request));
    return entry ? entry.response.clone() : undefined;
  }

  async put(request: string | FakeRequest, response: Response): Promise<void> {
    const url = this.toUrl(request).toString();
    const storedRequest: FakeRequest =
      typeof request === "string"
        ? { url, method: "GET" }
        : { ...request, url };
    this.entries.set(url, { request: storedRequest, response });
  }

  async delete(request: string | FakeRequest): Promise<boolean> {
    return this.entries.delete(this.keyFor(request));
  }

  has(url: string): boolean {
    return this.entries.has(this.keyFor(url));
  }

  get size(): number {
    return this.entries.size;
  }
}

interface FakeCaches {
  stores: Map<string, MemoryCache>;
  open(name: string): Promise<MemoryCache>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createHarness() {
  const listeners = new Map<string, Listener[]>();
  let fetchImpl: FetchImpl = () =>
    Promise.reject(new Error("unexpected network fetch"));
  const fetchMock = vi.fn((input: string | FakeRequest) => fetchImpl(input));
  const stores = new Map<string, MemoryCache>();

  const caches: FakeCaches = {
    stores,
    async open(name: string) {
      let cache = stores.get(name);
      if (!cache) {
        cache = new MemoryCache(fetchMock);
        stores.set(name, cache);
      }
      return cache;
    },
    async keys() {
      return Array.from(stores.keys());
    },
    async delete(name: string) {
      return stores.delete(name);
    },
  };

  const skipWaiting = vi.fn(async () => undefined);
  const claim = vi.fn(async () => undefined);
  const self = {
    location: { origin: ORIGIN },
    addEventListener(type: string, listener: Listener) {
      const current = listeners.get(type) ?? [];
      current.push(listener);
      listeners.set(type, current);
    },
    skipWaiting,
    clients: { claim },
  };

  const code = fs.readFileSync(
    path.resolve(process.cwd(), "public/sw.js"),
    "utf8",
  );
  vm.runInNewContext(code, {
    self,
    caches,
    fetch: fetchMock,
    URL,
    Response,
    Set,
  });

  function getListeners(type: string): Listener[] {
    return listeners.get(type) ?? [];
  }

  async function dispatchLifecycle(type: string): Promise<void> {
    const waits: Promise<unknown>[] = [];
    const event = {
      waitUntil(promise: Promise<unknown>) {
        waits.push(promise);
      },
    };
    for (const listener of getListeners(type)) listener(event);
    await Promise.all(waits);
  }

  function dispatchFetch(request: FakeRequest) {
    const waits: Promise<unknown>[] = [];
    let respondPromise: Promise<Response> | undefined;
    let waitUntilCalls = 0;
    const event = {
      request,
      respondWith(promise: Promise<Response>) {
        respondPromise = promise;
      },
      waitUntil(promise: Promise<unknown>) {
        waitUntilCalls += 1;
        waits.push(promise);
      },
    };
    for (const listener of getListeners("fetch")) listener(event);

    return {
      waitUntilCalls: () => waitUntilCalls,
      waitUntilPromises: waits,
      response: () => respondPromise,
      async settle(): Promise<Response | undefined> {
        const response = respondPromise ? await respondPromise : undefined;
        await Promise.all(waits);
        return response;
      },
    };
  }

  return {
    self,
    caches,
    fetchMock,
    setFetch(next: FetchImpl) {
      fetchImpl = next;
    },
    install: () => dispatchLifecycle("install"),
    activate: () => dispatchLifecycle("activate"),
    dispatchFetch,
  };
}

function html(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function image(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "image/png" },
  });
}

function routeHtml(route: string, assets: string[] = []): string {
  const tags = assets
    .map((asset) => `<script src="${asset}"></script>`)
    .join("");
  return `<html><body>${route}${tags}</body></html>`;
}

function pathnameOf(input: string | FakeRequest): string {
  return new URL(typeof input === "string" ? input : input.url, ORIGIN)
    .pathname;
}

describe("service worker", () => {
  it("install precaches shell routes and /_next/static assets from route HTML", async () => {
    const harness = createHarness();
    const assetsByRoute: Record<string, string[]> = {
      "/": ["/_next/static/chunks/app.js", "/_next/static/css/app.css"],
      "/pronostico": ["/_next/static/chunks/pronostico.js"],
      "/mapa": ["/_next/static/chunks/app.js"],
      "/alertas": [],
      "/offline": [],
    };
    harness.setFetch(async (input) => {
      const pathname = pathnameOf(input);
      if (pathname in assetsByRoute) {
        return html(routeHtml(pathname, assetsByRoute[pathname]));
      }
      if (pathname.startsWith("/_next/static/")) {
        return new Response("asset", { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });

    await harness.install();

    const shell = harness.caches.stores.get(SHELL_CACHE);
    const assets = harness.caches.stores.get(ASSETS_CACHE);
    expect(shell).toBeDefined();
    expect(assets).toBeDefined();
    for (const route of APP_SHELL) {
      expect(shell?.has(route)).toBe(true);
    }
    expect(assets?.has("/_next/static/chunks/app.js")).toBe(true);
    expect(assets?.has("/_next/static/css/app.css")).toBe(true);
    expect(assets?.has("/_next/static/chunks/pronostico.js")).toBe(true);
    expect(harness.self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it("install completes and calls skipWaiting when a route fetch fails", async () => {
    const harness = createHarness();
    const failedRoute = "/mapa";
    harness.setFetch(async (input) => {
      const pathname = pathnameOf(input);
      if (pathname === failedRoute) throw new Error("network down");
      if (pathname === "/_next/static/fail.js") {
        throw new Error("asset down");
      }
      if (APP_SHELL.includes(pathname)) {
        return html(
          routeHtml(
            pathname,
            pathname === "/"
              ? ["/_next/static/fail.js", "/_next/static/ok.js"]
              : [],
          ),
        );
      }
      if (pathname.startsWith("/_next/static/")) {
        return new Response("asset", { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });

    await expect(harness.install()).resolves.toBeUndefined();

    const shell = harness.caches.stores.get(SHELL_CACHE);
    const assets = harness.caches.stores.get(ASSETS_CACHE);
    expect(harness.self.skipWaiting).toHaveBeenCalledTimes(1);
    for (const route of APP_SHELL) {
      expect(shell?.has(route)).toBe(route !== failedRoute);
    }
    expect(assets?.has("/_next/static/ok.js")).toBe(true);
    expect(assets?.has("/_next/static/fail.js")).toBe(false);
  });

  it("navigation is network-first and updates the shell cache", async () => {
    const harness = createHarness();
    harness.setFetch(async (input) => {
      const pathname = pathnameOf(input);
      if (APP_SHELL.includes(pathname)) return html(routeHtml(pathname));
      return new Response("not found", { status: 404 });
    });
    await harness.install();

    harness.setFetch(async () => html("<html>fresh network</html>"));
    const navigation = harness.dispatchFetch({
      url: `${ORIGIN}/mapa`,
      method: "GET",
      mode: "navigate",
    });
    const response = await navigation.settle();
    expect(response?.ok).toBe(true);
    expect(await response?.text()).toContain("fresh network");

    const shell = harness.caches.stores.get(SHELL_CACHE);
    const cached = await shell?.match(`${ORIGIN}/mapa`);
    expect(await cached?.text()).toContain("fresh network");
  });

  it("navigation falls back to the cached page and then /offline when offline", async () => {
    const harness = createHarness();
    harness.setFetch(async (input) => {
      const pathname = pathnameOf(input);
      if (APP_SHELL.includes(pathname)) return html(routeHtml(pathname));
      return new Response("not found", { status: 404 });
    });
    await harness.install();
    harness.setFetch(() => Promise.reject(new Error("offline")));

    const cachedNavigation = harness.dispatchFetch({
      url: `${ORIGIN}/pronostico?day=1`,
      method: "GET",
      mode: "navigate",
    });
    const cachedResponse = await cachedNavigation.settle();
    expect(await cachedResponse?.text()).toContain("/pronostico");

    const unknownNavigation = harness.dispatchFetch({
      url: `${ORIGIN}/ruta-desconocida`,
      method: "GET",
      mode: "navigate",
    });
    const offlineResponse = await unknownNavigation.settle();
    expect(await offlineResponse?.text()).toContain("/offline");
  });

  it("tile requests use stale-while-revalidate and refresh the cache", async () => {
    const harness = createHarness();
    const tileUrl = `${ORIGIN}/api/tiles/8/120/200.png`;
    harness.setFetch(async () => image("tile-v1"));

    const first = harness.dispatchFetch({
      url: tileUrl,
      method: "GET",
      mode: "cors",
    });
    const firstResponse = await first.settle();
    expect(await firstResponse?.text()).toBe("tile-v1");

    const tiles = harness.caches.stores.get(TILES_CACHE);
    expect(tiles?.has(tileUrl)).toBe(true);

    const network = deferred<Response>();
    harness.setFetch(() => network.promise);
    const second = harness.dispatchFetch({
      url: tileUrl,
      method: "GET",
      mode: "cors",
    });
    const staleResponse = await second.response();
    expect(await staleResponse?.text()).toBe("tile-v1");

    network.resolve(image("tile-v2"));
    await Promise.all(second.waitUntilPromises);

    const cached = await tiles?.match(tileUrl);
    expect(await cached?.text()).toBe("tile-v2");
  });

  it("tile cache is bounded to 80 entries and evicts the oldest", async () => {
    const harness = createHarness();
    harness.setFetch(async (input) => image(`tile:${pathnameOf(input)}`));

    for (let index = 0; index < MAX_TILES + 5; index += 1) {
      const dispatch = harness.dispatchFetch({
        url: `${ORIGIN}/api/tiles/${index}.png`,
        method: "GET",
        mode: "cors",
      });
      await dispatch.settle();
    }

    const tiles = harness.caches.stores.get(TILES_CACHE);
    expect(tiles?.size).toBe(MAX_TILES);
    for (let index = 0; index < 5; index += 1) {
      expect(tiles?.has(`${ORIGIN}/api/tiles/${index}.png`)).toBe(false);
    }
    for (let index = 5; index < MAX_TILES + 5; index += 1) {
      expect(tiles?.has(`${ORIGIN}/api/tiles/${index}.png`)).toBe(true);
    }
  });

  it("never caches /api/ JSON and leaves non-GET and cross-origin requests untouched", () => {
    const harness = createHarness();
    harness.setFetch(async () => {
      throw new Error("fetch must not be called");
    });

    const api = harness.dispatchFetch({
      url: `${ORIGIN}/api/weather?lat=1&lon=2`,
      method: "GET",
      mode: "cors",
    });
    expect(api.response()).toBeUndefined();
    expect(api.waitUntilCalls()).toBe(0);

    const post = harness.dispatchFetch({
      url: `${ORIGIN}/`,
      method: "POST",
      mode: "navigate",
    });
    expect(post.response()).toBeUndefined();
    expect(post.waitUntilCalls()).toBe(0);

    const crossOrigin = harness.dispatchFetch({
      url: "https://cdn.example.com/api/tiles/1.png",
      method: "GET",
      mode: "cors",
    });
    expect(crossOrigin.response()).toBeUndefined();
    expect(crossOrigin.waitUntilCalls()).toBe(0);

    expect(harness.fetchMock).not.toHaveBeenCalled();
    expect(harness.caches.stores.size).toBe(0);
  });

  it("calls event.waitUntil synchronously when dispatching a tile fetch", async () => {
    const harness = createHarness();
    const pending = deferred<Response>();
    harness.setFetch(() => pending.promise);

    const dispatch = harness.dispatchFetch({
      url: `${ORIGIN}/api/tiles/1.png`,
      method: "GET",
      mode: "cors",
    });
    expect(dispatch.waitUntilCalls()).toBe(1);

    pending.resolve(image("tile"));
    const response = await dispatch.settle();
    expect(await response?.text()).toBe("tile");
  });

  it("keeps successful network responses when cache writes reject", async () => {
    const harness = createHarness();
    harness.setFetch(async (input) => {
      const pathname = pathnameOf(input);
      if (APP_SHELL.includes(pathname)) return html(routeHtml(pathname));
      return new Response("not found", { status: 404 });
    });
    await harness.install();

    const shell = harness.caches.stores.get(SHELL_CACHE);
    expect(shell).toBeDefined();
    if (!shell) throw new Error("shell cache missing");
    vi.spyOn(shell, "put").mockRejectedValue(new Error("quota exceeded"));

    harness.setFetch(async () => html("<html>network ok</html>"));
    const navigation = harness.dispatchFetch({
      url: `${ORIGIN}/alertas`,
      method: "GET",
      mode: "navigate",
    });
    const response = await navigation.settle();
    expect(response?.ok).toBe(true);
    expect(await response?.text()).toBe("<html>network ok</html>");

    const tileHarness = createHarness();
    tileHarness.setFetch(async () => image("tile network"));
    const tileCache = await tileHarness.caches.open(TILES_CACHE);
    vi.spyOn(tileCache, "put").mockRejectedValue(new Error("quota exceeded"));
    const tile = tileHarness.dispatchFetch({
      url: `${ORIGIN}/api/tiles/1.png`,
      method: "GET",
      mode: "cors",
    });
    const tileResponse = await tile.settle();
    expect(tileResponse?.ok).toBe(true);
    expect(await tileResponse?.text()).toBe("tile network");
  });
});
