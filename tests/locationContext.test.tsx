// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocationProvider, useLocation } from "@/contexts/LocationContext";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import {
  createDeferred,
  flushPromises,
  jsonResponse,
  textErrorResponse,
} from "./helpers/async";
import { createMemoryStorage } from "./helpers/storage";

type FetchMock = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

type GeolocationSuccess = (position: GeolocationPosition) => void;
type GeolocationError = (error: GeolocationPositionError) => void;

const STORAGE_KEY = "atmospheric-location";
const fetchMock = vi.fn<FetchMock>();

const originalGeolocationDescriptor = Object.getOwnPropertyDescriptor(
  window.navigator,
  "geolocation",
);
const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(
  window,
  "localStorage",
);

function LocationProbe() {
  const { location, locationName, selectCity } = useLocation();

  return (
    <div>
      <span data-testid="coords">{`${location.lat},${location.lon}`}</span>
      <span data-testid="name">{locationName}</span>
      <button
        type="button"
        onClick={() =>
          selectCity({
            name: "Lima",
            country: "PE",
            lat: -12.0464,
            lon: -77.0428,
            displayName: "Lima, PE",
          })
        }
      >
        Seleccionar Lima
      </button>
    </div>
  );
}

function renderLocation() {
  return render(
    <LocationProvider>
      <LocationProbe />
    </LocationProvider>,
  );
}

function installGeolocation() {
  const successCallbacks: GeolocationSuccess[] = [];
  const errorCallbacks: GeolocationError[] = [];
  const getCurrentPosition = vi.fn(
    (
      success: GeolocationSuccess,
      error?: GeolocationError | null,
    ) => {
      successCallbacks.push(success);
      if (error) errorCallbacks.push(error);
    },
  );

  Object.defineProperty(window.navigator, "geolocation", {
    value: { getCurrentPosition },
    configurable: true,
  });

  return { getCurrentPosition, successCallbacks, errorCallbacks };
}

function makePosition(latitude: number, longitude: number): GeolocationPosition {
  return {
    coords: { latitude, longitude },
  } as unknown as GeolocationPosition;
}

function storedLocation(): unknown {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw === null ? null : (JSON.parse(raw) as unknown);
}

function callSignal(callIndex: number): AbortSignal | null | undefined {
  const init = fetchMock.mock.calls[callIndex]?.[1];
  return init?.signal;
}

beforeEach(() => {
  // Vitest's jsdom global population skips `localStorage` on Node 24 because
  // Node defines an experimental global getter; install a deterministic copy.
  Object.defineProperty(window, "localStorage", {
    value: createMemoryStorage(),
    configurable: true,
  });
  window.history.replaceState(null, "", "/");
  fetchMock.mockReset();
  fetchMock.mockRejectedValue(new Error("fetch was not stubbed in this test"));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  if (originalGeolocationDescriptor) {
    Object.defineProperty(
      window.navigator,
      "geolocation",
      originalGeolocationDescriptor,
    );
  } else {
    Reflect.deleteProperty(window.navigator, "geolocation");
  }
  if (originalLocalStorageDescriptor) {
    Object.defineProperty(
      window,
      "localStorage",
      originalLocalStorageDescriptor,
    );
  } else {
    Reflect.deleteProperty(window, "localStorage");
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("LocationContext", () => {
  it.each([
    "not-json",
    "null",
    "[]",
    JSON.stringify({ location: { lat: "1", lon: 2 }, name: "X" }),
    JSON.stringify({ location: { lat: 1, lon: 2 }, name: 5 }),
    JSON.stringify({ location: { lat: 1 }, name: "X" }),
  ])("falls back to the default and cleans storage for malformed shape %s", (raw) => {
    installGeolocation();
    window.localStorage.setItem(STORAGE_KEY, raw);

    renderLocation();

    expect(screen.getByTestId("coords").textContent).toBe(
      `${DEFAULT_LOCATION.lat},${DEFAULT_LOCATION.lon}`,
    );
    expect(screen.getByTestId("name").textContent).toBe(DEFAULT_LOCATION.name);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("honors a valid stored location and skips geolocation", () => {
    const { getCurrentPosition } = installGeolocation();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        location: { lat: -33.0472, lon: -71.6127 },
        name: "Valparaíso",
      }),
    );

    renderLocation();

    expect(screen.getByTestId("coords").textContent).toBe("-33.0472,-71.6127");
    expect(screen.getByTestId("name").textContent).toBe("Valparaíso");
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(storedLocation()).toEqual({
      location: { lat: -33.0472, lon: -71.6127 },
      name: "Valparaíso",
    });
  });

  it("lets a later city selection win over an in-flight geolocation", async () => {
    const { getCurrentPosition, successCallbacks } = installGeolocation();

    renderLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(successCallbacks).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Seleccionar Lima" }));

    expect(screen.getByTestId("coords").textContent).toBe(
      "-12.0464,-77.0428",
    );
    expect(screen.getByTestId("name").textContent).toBe("Lima");

    await act(async () => {
      successCallbacks[0](makePosition(-33.5, -70.6));
      await flushPromises();
    });

    expect(screen.getByTestId("coords").textContent).toBe(
      "-12.0464,-77.0428",
    );
    expect(screen.getByTestId("name").textContent).toBe("Lima");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(storedLocation()).toEqual({
      location: { lat: -12.0464, lon: -77.0428 },
      name: "Lima",
    });
  });

  it("commits coordinates immediately with the fallback name before the lookup, then updates the name on success (S6)", async () => {
    const { successCallbacks } = installGeolocation();
    const deferred = createDeferred<Response>();
    fetchMock.mockImplementation(() => deferred.promise);

    renderLocation();

    await act(async () => {
      successCallbacks[0](makePosition(-33.4489, -70.6693));
    });

    expect(screen.getByTestId("coords").textContent).toBe(
      "-33.4489,-70.6693",
    );
    expect(screen.getByTestId("name").textContent).toBe("-33.45, -70.67");
    expect(storedLocation()).toEqual({
      location: { lat: -33.4489, lon: -70.6693 },
      name: "-33.45, -70.67",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/weather?lat=-33.4489&lon=-70.6693",
    );

    await act(async () => {
      deferred.resolve(jsonResponse({ location: "Santiago", country: "CL" }));
      await flushPromises();
    });

    expect(screen.getByTestId("coords").textContent).toBe(
      "-33.4489,-70.6693",
    );
    expect(screen.getByTestId("name").textContent).toBe("Santiago, CL");
    expect(storedLocation()).toEqual({
      location: { lat: -33.4489, lon: -70.6693 },
      name: "Santiago, CL",
    });
  });

  it("keeps the committed coordinates and fallback name when the lookup responds with res.ok false", async () => {
    const { successCallbacks } = installGeolocation();
    fetchMock.mockResolvedValue(textErrorResponse(500));

    renderLocation();

    await act(async () => {
      successCallbacks[0](makePosition(-33.5, -70.6));
      await flushPromises();
    });

    expect(screen.getByTestId("coords").textContent).toBe("-33.5,-70.6");
    expect(screen.getByTestId("name").textContent).toBe("-33.50, -70.60");
    expect(storedLocation()).toEqual({
      location: { lat: -33.5, lon: -70.6 },
      name: "-33.50, -70.60",
    });
  });

  it("aborts the name lookup after the 8s timeout and keeps the fallback name (S6)", async () => {
    vi.useFakeTimers();
    const { successCallbacks } = installGeolocation();
    const deferred = createDeferred<Response>();
    fetchMock.mockImplementation(() => deferred.promise);

    renderLocation();

    await act(async () => {
      successCallbacks[0](makePosition(-33.5, -70.6));
    });

    const signal = callSignal(0);
    expect(signal?.aborted).toBe(false);

    act(() => {
      vi.advanceTimersByTime(7999);
    });
    expect(signal?.aborted).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(signal?.aborted).toBe(true);

    await act(async () => {
      const abortError = new Error("Aborted");
      abortError.name = "AbortError";
      deferred.reject(abortError);
      await flushPromises();
    });

    expect(screen.getByTestId("coords").textContent).toBe("-33.5,-70.6");
    expect(screen.getByTestId("name").textContent).toBe("-33.50, -70.60");
  });

  it("persists the current location on geolocation denial so later mounts skip geolocation (S6)", async () => {
    const { getCurrentPosition, errorCallbacks } = installGeolocation();

    const firstMount = renderLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(errorCallbacks).toHaveLength(1);

    await act(async () => {
      errorCallbacks[0]({ code: 1 } as GeolocationPositionError);
    });

    expect(storedLocation()).toEqual({
      location: {
        lat: DEFAULT_LOCATION.lat,
        lon: DEFAULT_LOCATION.lon,
      },
      name: DEFAULT_LOCATION.name,
    });
    expect(fetchMock).not.toHaveBeenCalled();

    firstMount.unmount();

    renderLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("coords").textContent).toBe(
      `${DEFAULT_LOCATION.lat},${DEFAULT_LOCATION.lon}`,
    );
    expect(screen.getByTestId("name").textContent).toBe(DEFAULT_LOCATION.name);
  });

  it("does not persist on a transient geolocation error so later mounts retry", async () => {
    const { getCurrentPosition, errorCallbacks } = installGeolocation();

    const firstMount = renderLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);

    await act(async () => {
      errorCallbacks[0]({ code: 3 } as GeolocationPositionError);
    });

    expect(storedLocation()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    firstMount.unmount();

    renderLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it("throws when useLocation is used outside a LocationProvider", () => {
    expect(() => render(<LocationProbe />)).toThrow(
      "useLocation must be used within a LocationProvider",
    );
  });

  it("adopts a valid permalink location over stored data and skips geolocation (S2)", () => {
    const { getCurrentPosition } = installGeolocation();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        location: { lat: -33.0472, lon: -71.6127 },
        name: "Valparaíso",
      }),
    );
    window.history.replaceState(
      null,
      "",
      "/mapa?vista=lluvia&lat=-33.4489&lon=-70.6693&name=Santiago%2C%20Chile",
    );

    renderLocation();

    expect(screen.getByTestId("coords").textContent).toBe(
      "-33.4489,-70.6693",
    );
    expect(screen.getByTestId("name").textContent).toBe("Santiago, Chile");
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(storedLocation()).toEqual({
      location: { lat: -33.4489, lon: -70.6693 },
      name: "Santiago, Chile",
    });

    const params = new URLSearchParams(window.location.search);
    expect(window.location.pathname).toBe("/mapa");
    expect(params.get("vista")).toBe("lluvia");
    expect(params.get("lat")).toBe("-33.4489");
    expect(params.get("lon")).toBe("-70.6693");
    expect(params.get("name")).toBe("Santiago, Chile");
  });

  it("uses a coordinate fallback name when a permalink omits name (S2)", () => {
    const { getCurrentPosition } = installGeolocation();
    window.history.replaceState(null, "", "/?lat=-33.4489&lon=-70.6693");

    renderLocation();

    expect(screen.getByTestId("coords").textContent).toBe(
      "-33.4489,-70.6693",
    );
    expect(screen.getByTestId("name").textContent).toBe("-33.45, -70.67");
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it.each([
    "?lat=91&lon=0",
    "?lat=-91&lon=0",
    "?lat=0&lon=181",
    "?lat=0&lon=-181",
    "?lat=abc&lon=0",
    "?lat=0&lon=abc",
    "?lat=1&lon=Infinity",
    "?lat=1",
    "?lon=2",
    "?lat=&lon=2",
    "?lat=1&lon=",
  ])("ignores invalid permalink %s and runs the normal flow (S2)", (search) => {
    const { getCurrentPosition } = installGeolocation();
    window.history.replaceState(null, "", `/${search}`);

    renderLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("coords").textContent).toBe(
      `${DEFAULT_LOCATION.lat},${DEFAULT_LOCATION.lon}`,
    );
    expect(screen.getByTestId("name").textContent).toBe(DEFAULT_LOCATION.name);
  });

  it("honors a valid stored location when the permalink is invalid (S2)", () => {
    const { getCurrentPosition } = installGeolocation();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        location: { lat: -33.0472, lon: -71.6127 },
        name: "Valparaíso",
      }),
    );
    window.history.replaceState(null, "", "/?lat=200&lon=-71.6127");

    renderLocation();

    expect(screen.getByTestId("coords").textContent).toBe(
      "-33.0472,-71.6127",
    );
    expect(screen.getByTestId("name").textContent).toBe("Valparaíso");
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it("updates the URL query on city selection while preserving other params (S2)", () => {
    installGeolocation();
    window.history.replaceState(null, "", "/?foo=bar");

    renderLocation();
    fireEvent.click(screen.getByRole("button", { name: "Seleccionar Lima" }));

    const params = new URLSearchParams(window.location.search);
    expect(window.location.pathname).toBe("/");
    expect(params.get("foo")).toBe("bar");
    expect(params.get("lat")).toBe("-12.0464");
    expect(params.get("lon")).toBe("-77.0428");
    expect(params.get("name")).toBe("Lima");
  });

  it("updates the URL query when geolocation commits a location and name (S2)", async () => {
    const { successCallbacks } = installGeolocation();
    const deferred = createDeferred<Response>();
    fetchMock.mockImplementation(() => deferred.promise);
    window.history.replaceState(null, "", "/?foo=bar");

    renderLocation();

    await act(async () => {
      successCallbacks[0](makePosition(-33.4489, -70.6693));
    });

    let params = new URLSearchParams(window.location.search);
    expect(params.get("foo")).toBe("bar");
    expect(params.get("lat")).toBe("-33.4489");
    expect(params.get("lon")).toBe("-70.6693");
    expect(params.get("name")).toBe("-33.45, -70.67");

    await act(async () => {
      deferred.resolve(jsonResponse({ location: "Santiago", country: "CL" }));
      await flushPromises();
    });

    params = new URLSearchParams(window.location.search);
    expect(params.get("name")).toBe("Santiago, CL");
  });
});
