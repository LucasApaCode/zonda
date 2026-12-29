import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  generateCacheKey,
  weatherCache,
} from "@/lib/utils/cache";
import { CACHE_CONFIG } from "@/lib/constants/weather.constants";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2024-01-01T00:00:00.000Z"));
  weatherCache.clear();
});

afterEach(() => {
  weatherCache.clear();
  vi.useRealTimers();
});

describe("weatherCache", () => {
  it("expires entries after the TTL", () => {
    weatherCache.set("entry", { value: 1 });

    expect(weatherCache.get("entry")).toEqual({ value: 1 });

    vi.advanceTimersByTime(CACHE_CONFIG.TTL_MS);
    expect(weatherCache.get("entry")).toEqual({ value: 1 });

    vi.advanceTimersByTime(1);
    expect(weatherCache.get("entry")).toBeNull();
  });

  it("supports has, delete and clear behavior", () => {
    weatherCache.set("a", 1);
    expect(weatherCache.has("a")).toBe(true);
    expect(weatherCache.delete("a")).toBe(true);
    expect(weatherCache.has("a")).toBe(false);
    expect(weatherCache.delete("a")).toBe(false);

    weatherCache.set("b", 2);
    weatherCache.set("c", 3);
    weatherCache.clear();
    expect(weatherCache.has("b")).toBe(false);
    expect(weatherCache.has("c")).toBe(false);
    expect(weatherCache.getStats().total).toBe(0);
  });
});

describe("generateCacheKey", () => {
  it("rounds coordinates to 4 decimals and preserves the output shape (S3)", () => {
    expect(generateCacheKey("current", -33.44892, -70.66931)).toBe(
      "current:-33.4489,-70.6693:",
    );
    expect(
      generateCacheKey("current", -33.4489, -70.6693, { units: "metric" }),
    ).toBe('current:-33.4489,-70.6693:{"units":"metric"}');
  });

  it("canonicalizes params key order so keys are insertion-order independent", () => {
    const first = generateCacheKey("weather", 1.23456, 2.34567, {
      b: 2,
      a: 1,
    });
    const second = generateCacheKey("weather", 1.23456, 2.34567, {
      a: 1,
      b: 2,
    });

    expect(first).toBe(second);
    expect(first).toBe('weather:1.2346,2.3457:{"a":1,"b":2}');
  });
});
