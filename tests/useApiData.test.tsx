// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useApiData } from "@/hooks/useApiData";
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
let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

function renderUseApiData(initialUrl: string | null) {
  return renderHook(
    ({ url }: { url: string | null }) =>
      useApiData<{ value: string }>({
        url,
        errorMessage: "No se pudo cargar el clima",
        logLabel: "useApiData-test",
      }),
    { initialProps: { url: initialUrl } },
  );
}

function callSignal(callIndex: number): AbortSignal | null | undefined {
  const init = fetchMock.mock.calls[callIndex]?.[1];
  return init?.signal;
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockRejectedValue(new Error("fetch was not stubbed in this test"));
  vi.stubGlobal("fetch", fetchMock);
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useApiData", () => {
  it("loads data for a valid url and stops loading (existing behavior preserved)", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ value: "ok" }));

    const { result } = renderUseApiData("/api/weather?lat=1&lon=2");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/weather?lat=1&lon=2");
    expect(callSignal(0)).toBeDefined();
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await flushPromises();
    });

    expect(result.current.data).toEqual({ value: "ok" });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("aborts the previous in-flight request when a new url starts", async () => {
    const first = createDeferred<Response>();
    const second = createDeferred<Response>();

    fetchMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const { result, rerender } = renderUseApiData("/api/weather?city=a");
    const firstSignal = callSignal(0);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(firstSignal?.aborted).toBe(false);

    rerender({ url: "/api/weather?city=b" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(firstSignal?.aborted).toBe(true);
    expect(callSignal(1)?.aborted).toBe(false);

    await act(async () => {
      second.resolve(jsonResponse({ value: "second" }));
      await flushPromises();
    });

    expect(result.current.data).toEqual({ value: "second" });
    expect(result.current.isLoading).toBe(false);
  });

  it("ignores a stale response that resolves after a newer request started", async () => {
    const first = createDeferred<Response>();
    const second = createDeferred<Response>();

    fetchMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const { result, rerender } = renderUseApiData("/api/weather?city=a");
    rerender({ url: "/api/weather?city=b" });

    await act(async () => {
      first.resolve(jsonResponse({ value: "stale" }));
      await flushPromises();
    });

    expect(result.current.data).toBeNull();
    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toBeNull();

    await act(async () => {
      second.resolve(jsonResponse({ value: "fresh" }));
      await flushPromises();
    });

    expect(result.current.data).toEqual({ value: "fresh" });
    expect(result.current.isLoading).toBe(false);
  });

  it("normalizes a non-JSON HTTP error to {code, message, timestamp}", async () => {
    fetchMock.mockResolvedValue(
      textErrorResponse(503, "<html>Service Unavailable</html>"),
    );

    const { result } = renderUseApiData("/api/weather?lat=1&lon=2");

    await act(async () => {
      await flushPromises();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toEqual({
      code: 503,
      message: "No se pudo cargar el clima",
      timestamp: expect.any(Number),
    });
    expect(Object.keys(result.current.error ?? {}).sort()).toEqual([
      "code",
      "message",
      "timestamp",
    ]);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "[useApiData-test] Error:",
      result.current.error,
    );
  });

  it("maps a network failure to NETWORK_ERROR", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const { result } = renderUseApiData("/api/weather?lat=1&lon=2");

    await act(async () => {
      await flushPromises();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toEqual({
      code: "NETWORK_ERROR",
      message: "Failed to fetch",
      timestamp: expect.any(Number),
    });
  });

  it("aborts the in-flight request on unmount", () => {
    const pending = createDeferred<Response>();
    fetchMock.mockImplementation(() => pending.promise);

    const { unmount } = renderUseApiData("/api/weather?lat=1&lon=2");
    const signal = callSignal(0);

    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });

  it("aborts the in-flight request and stops loading when url becomes null (S4)", async () => {
    const pending = createDeferred<Response>();
    fetchMock.mockImplementation(() => pending.promise);

    const { result, rerender } = renderUseApiData("/api/weather?lat=1&lon=2");
    const signal = callSignal(0);

    expect(result.current.isLoading).toBe(true);
    expect(signal?.aborted).toBe(false);

    rerender({ url: null });

    expect(signal?.aborted).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(jsonResponse({ value: "late" }));
      await flushPromises();
    });

    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });
});
