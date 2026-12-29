// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useSearch } from "@/hooks/useSearch";
import type { CitySearchResult } from "@/lib/types/weather.types";
import {
  createDeferred,
  flushPromises,
  jsonResponse,
  textErrorResponse,
} from "./helpers/async";

type FetchMock = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

const fetchMock = vi.fn<FetchMock>();

const SANTIAGO: CitySearchResult = {
  name: "Santiago",
  country: "CL",
  lat: -33.4489,
  lon: -70.6693,
  displayName: "Santiago, CL",
};

const LIMA: CitySearchResult = {
  name: "Lima",
  country: "PE",
  lat: -12.0464,
  lon: -77.0428,
  displayName: "Lima, PE",
};

function renderUseSearch(options?: { debounceMs?: number; minChars?: number }) {
  return renderHook(() => useSearch(options));
}

function callSignal(callIndex: number): AbortSignal | null | undefined {
  const init = fetchMock.mock.calls[callIndex]?.[1];
  return init?.signal;
}

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  fetchMock.mockRejectedValue(new Error("fetch was not stubbed in this test"));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("useSearch", () => {
  it("debounces the request and reports loading during the debounce window", async () => {
    const deferred = createDeferred<Response>();
    fetchMock.mockImplementation(() => deferred.promise);

    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("sa");
    });

    expect(result.current.query).toBe("sa");
    expect(result.current.isLoading).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(299);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(1);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/search?q=sa");
    expect(callSignal(0)).toBeDefined();
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      deferred.resolve(jsonResponse([SANTIAGO]));
      await flushPromises();
    });

    expect(result.current.results).toEqual([SANTIAGO]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("aborts and invalidates the in-flight request immediately on setQuery (S5)", async () => {
    const first = createDeferred<Response>();
    const second = createDeferred<Response>();
    fetchMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("sa");
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstSignal = callSignal(0);
    expect(firstSignal?.aborted).toBe(false);

    act(() => {
      result.current.setQuery("li");
    });

    // Invalidation happens immediately, before the new debounce fires.
    expect(firstSignal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.results).toEqual([]);

    // A stale response during the debounce window cannot touch state.
    await act(async () => {
      first.resolve(jsonResponse([SANTIAGO]));
      await flushPromises();
    });

    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/search?q=li");

    await act(async () => {
      second.resolve(jsonResponse([LIMA]));
      await flushPromises();
    });

    expect(result.current.results).toEqual([LIMA]);
    expect(result.current.isLoading).toBe(false);
  });

  it("ignores a stale error and finalizer from an invalidated request", async () => {
    const first = createDeferred<Response>();
    const second = createDeferred<Response>();
    fetchMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("sa");
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    act(() => {
      result.current.setQuery("li");
    });

    await act(async () => {
      first.reject(new Error("Error en la búsqueda"));
      await flushPromises();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    await act(async () => {
      second.resolve(jsonResponse([LIMA]));
      await flushPromises();
    });

    expect(result.current.results).toEqual([LIMA]);
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it("sets an error and clears results when the search fails", async () => {
    fetchMock.mockResolvedValue(textErrorResponse(500));

    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("sa");
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    await act(async () => {
      await flushPromises();
    });

    expect(result.current.error).toBe("No se pudieron cargar los resultados");
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("does not fetch below minChars and keeps results empty", async () => {
    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("s");
    });

    expect(result.current.query).toBe("s");
    expect(result.current.isLoading).toBe(false);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("clearResults cancels a pending debounce and resets state", async () => {
    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("sa");
    });

    act(() => {
      result.current.clearResults();
    });

    expect(result.current.query).toBe("");
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clearResults aborts the in-flight request and ignores its late response", async () => {
    const deferred = createDeferred<Response>();
    fetchMock.mockImplementation(() => deferred.promise);

    const { result } = renderUseSearch({ debounceMs: 300, minChars: 2 });

    act(() => {
      result.current.setQuery("sa");
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    const signal = callSignal(0);
    expect(signal?.aborted).toBe(false);

    act(() => {
      result.current.clearResults();
    });

    expect(signal?.aborted).toBe(true);
    expect(result.current.query).toBe("");
    expect(result.current.results).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();

    await act(async () => {
      deferred.resolve(jsonResponse([SANTIAGO]));
      await flushPromises();
    });

    expect(result.current.results).toEqual([]);
    expect(result.current.query).toBe("");
    expect(result.current.isLoading).toBe(false);
  });

  it("clears the debounce timer and aborts on unmount", async () => {
    const deferred = createDeferred<Response>();
    fetchMock.mockImplementation(() => deferred.promise);

    const { result, unmount } = renderUseSearch({
      debounceMs: 300,
      minChars: 2,
    });

    act(() => {
      result.current.setQuery("sa");
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    const signal = callSignal(0);
    unmount();

    expect(signal?.aborted).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
