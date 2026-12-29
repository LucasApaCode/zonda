import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { calculateApproximateUV } from "@/lib/utils/uv";
import { OpenMeteoService } from "@/lib/services/openMeteoService";
import { weatherCache } from "@/lib/utils/cache";
import { GET } from "@/app/api/uv-index/route";
import type { OpenMeteoForecastResponse } from "@/lib/services/openMeteoService";

vi.mock("@/lib/services/openMeteoService", () => ({
  OpenMeteoService: {
    forecast: vi.fn(),
  },
}));

const HOUR = 3600;

function noonUv(
  latitude: number,
  timestamp: number,
  timezoneOffsetSeconds: number,
): number {
  return calculateApproximateUV(
    latitude,
    timestamp,
    timestamp - HOUR,
    timestamp + HOUR,
    0,
    timezoneOffsetSeconds,
  );
}

afterEach(() => {
  vi.clearAllMocks();
  weatherCache.clear();
});

describe("calculateApproximateUV", () => {
  it("returns 0 without NaN when sunrise equals sunset", () => {
    const result = calculateApproximateUV(-33, 1000, 1000, 1000, 0, -10800);

    expect(result).toBe(0);
    expect(Number.isNaN(result)).toBe(false);
  });

  it("returns 0 at night (before sunrise and after sunset)", () => {
    expect(calculateApproximateUV(-33, 900, 1000, 2000, 0, 0)).toBe(0);
    expect(calculateApproximateUV(-33, 2100, 1000, 2000, 0, 0)).toBe(0);
  });

  it("resolves the month from the city timezone offset, independent of server TZ", () => {
    // UTC August 31 20:00 is September 1 06:00 in UTC+10.
    const timestamp = Date.UTC(2024, 7, 31, 20, 0, 0) / 1000;

    expect(noonUv(60, timestamp, 0)).toBe(10.8);
    expect(noonUv(60, timestamp, 10 * HOUR)).toBe(9);
    expect(noonUv(-60, timestamp, 0)).toBe(6.3);
    expect(noonUv(-60, timestamp, 10 * HOUR)).toBe(9);

    const previousTz = process.env.TZ;
    try {
      process.env.TZ = "UTC";
      const inUtc = noonUv(60, timestamp, 10 * HOUR);

      process.env.TZ = "America/Los_Angeles";
      const inLosAngeles = noonUv(60, timestamp, 10 * HOUR);

      process.env.TZ = "Asia/Tokyo";
      const inTokyo = noonUv(60, timestamp, 10 * HOUR);

      expect(inLosAngeles).toBe(inUtc);
      expect(inTokyo).toBe(inUtc);
    } finally {
      if (previousTz === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = previousTz;
      }
    }
  });

  it("has seasonal arrays symmetric per hemisphere", () => {
    const high = 10.8;
    const low = 6.3;
    const mid = 9;

    const north = Array.from({ length: 12 }, (_, month) => {
      const timestamp = Date.UTC(2024, month, 15, 12, 0, 0) / 1000;
      return noonUv(60, timestamp, 0);
    });
    const south = Array.from({ length: 12 }, (_, month) => {
      const timestamp = Date.UTC(2024, month, 15, 12, 0, 0) / 1000;
      return noonUv(-60, timestamp, 0);
    });

    expect(north).toEqual([
      low,
      low,
      mid,
      mid,
      high,
      high,
      high,
      high,
      mid,
      mid,
      low,
      low,
    ]);
    expect(south).toEqual([
      high,
      high,
      mid,
      mid,
      low,
      low,
      low,
      low,
      mid,
      mid,
      high,
      high,
    ]);
    for (let month = 0; month < 12; month++) {
      expect(south[month]).toBe(north[(month + 6) % 12]);
    }
  });
});

describe("uv-index route (Open-Meteo)", () => {
  function forecastFixture(): OpenMeteoForecastResponse {
    const now = Math.floor(Date.now() / 1000);
    const hourSlot = now - 60;
    const dayStart = Math.floor(now / 86400) * 86400;
    return {
      latitude: -33.45,
      longitude: -70.67,
      utc_offset_seconds: 0,
      timezone: "UTC",
      hourly: { time: [hourSlot], uv_index: [5.5] },
      daily: { time: [dayStart], uv_index_max: [8] },
    };
  }

  it("returns the mapped Open-Meteo UV index with isApproximation false", async () => {
    vi.mocked(OpenMeteoService.forecast).mockResolvedValue(
      forecastFixture(),
    );

    const request = new NextRequest(
      "http://localhost/api/uv-index?lat=-33.45&lon=-70.67",
    );
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      value: 5.5,
      maxValue: 8,
      isApproximation: false,
    });
    expect(typeof body.level).toBe("string");
    expect(typeof body.timestamp).toBe("number");
  });

  it("returns 500 when the upstream forecast call fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(OpenMeteoService.forecast).mockRejectedValue(
      new Error("upstream down"),
    );

    const request = new NextRequest(
      "http://localhost/api/uv-index?lat=10&lon=20",
    );
    const response = await GET(request);

    expect(response.status).toBe(500);
    errorSpy.mockRestore();
  });
});
