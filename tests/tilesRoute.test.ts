import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type FetchMock = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

type TileRouteGet = (
  request: Request,
  context: {
    params: Promise<{ layer: string; z: string; x: string; y: string }>;
  },
) => Promise<Response>;

const fetchMock = vi.fn<FetchMock>();
let GET: TileRouteGet;

function tileContext(layer: string, z: string, x: string, y: string) {
  return { params: Promise.resolve({ layer, z, x, y }) };
}

function tileRequest(layer = "clouds_new", z = "1", x = "1", y = "0") {
  return new Request(
    `http://localhost/api/tiles/${layer}/${z}/${x}/${y}`,
  );
}

beforeAll(async () => {
  vi.stubEnv("OPENWEATHER_API_KEY", "test-api-key");
  const routeModule = await import(
    "@/app/api/tiles/[layer]/[z]/[x]/[y]/route"
  );
  GET = routeModule.GET as TileRouteGet;
});

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockRejectedValue(new Error("fetch was not stubbed in this test"));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/tiles/[layer]/[z]/[x]/[y]", () => {
  it("proxies the tile and returns near-real-time cache headers (S7)", async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "image/png" },
      }),
    );

    const response = await GET(
      tileRequest(),
      tileContext("clouds_new", "1", "1", "0"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=600, stale-while-revalidate=3600",
    );
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([
      1, 2, 3,
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [upstreamUrl, init] = fetchMock.mock.calls[0];
    expect(upstreamUrl).toBe(
      "https://tile.openweathermap.org/map/clouds_new/1/1/0.png?appid=test-api-key",
    );
    expect(init?.signal).toBeDefined();
  });

  it("keeps validation 400 responses for invalid layer and coordinates", async () => {
    const invalidLayer = await GET(
      tileRequest("bogus"),
      tileContext("bogus", "1", "0", "0"),
    );
    expect(invalidLayer.status).toBe(400);
    expect(await invalidLayer.json()).toEqual({ error: "Invalid tile layer" });

    const invalidCoords = await GET(
      tileRequest("clouds_new", "1", "2", "0"),
      tileContext("clouds_new", "1", "2", "0"),
    );
    expect(invalidCoords.status).toBe(400);
    expect(await invalidCoords.json()).toEqual({
      error: "Invalid tile coordinates",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 for an upstream 404 without logging an upstream error", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    const response = await GET(
      tileRequest(),
      tileContext("clouds_new", "1", "1", "0"),
    );

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
    expect(console.error).not.toHaveBeenCalled();
  });

  it("logs the upstream status and returns an empty 502 for non-404 failures (S7)", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    const response = await GET(
      tileRequest(),
      tileContext("clouds_new", "1", "1", "0"),
    );

    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
    expect(console.error).toHaveBeenCalledWith(
      "[API /tiles] Upstream error status:",
      503,
    );
  });

  it("arms the upstream fetch with a 5 s abort timeout (S7)", async () => {
    const controller = new AbortController();
    const timeoutSpy = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(controller.signal);
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    const response = await GET(
      tileRequest(),
      tileContext("clouds_new", "1", "1", "0"),
    );

    expect(response.status).toBe(200);
    expect(timeoutSpy).toHaveBeenCalledTimes(1);
    expect(timeoutSpy).toHaveBeenCalledWith(5000);
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.signal).toBe(controller.signal);
  });

  it("aborts the fetch signal when the timeout fires (S7)", async () => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);

    let observedSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url, init) => {
      observedSignal = init?.signal as AbortSignal;
      return new Promise((_resolve, reject) => {
        observedSignal?.addEventListener("abort", () => {
          const error = new Error("The operation was aborted due to timeout");
          error.name = "TimeoutError";
          reject(error);
        });
        controller.abort();
      });
    });

    const response = await GET(
      tileRequest(),
      tileContext("clouds_new", "1", "1", "0"),
    );

    expect(observedSignal?.aborted).toBe(true);
    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
    expect(console.error).toHaveBeenCalledWith(
      "[API /tiles] Upstream fetch failed:",
      "TimeoutError",
    );
  });

  it("returns an empty 502 and logs the timeout error name when the upstream fetch fails", async () => {
    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    fetchMock.mockRejectedValue(timeoutError);

    const response = await GET(
      tileRequest(),
      tileContext("clouds_new", "1", "1", "0"),
    );

    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
    expect(console.error).toHaveBeenCalledWith(
      "[API /tiles] Upstream fetch failed:",
      "TimeoutError",
    );
  });
});
