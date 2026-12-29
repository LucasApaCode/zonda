import { afterEach, describe, expect, it, vi } from "vitest";
import {
  mapCurrentWeather,
  mapHourlyForecast,
  mapDailyForecast,
} from "@/lib/utils/weatherMapper";
import {
  makeCurrentResponse,
  makeForecastItem,
  makeForecastResponse,
} from "./helpers/fixtures";

const HOUR = 3600;

/**
 * Timestamp UTC para una hora local de la ciudad, dado su offset en segundos.
 */
function cityTimestamp(
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
  timezoneOffsetSeconds: number,
): number {
  return (
    Date.UTC(year, monthIndex, day, hour, 0, 0) / 1000 - timezoneOffsetSeconds
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("mapCurrentWeather", () => {
  it("formats dates in the city timezone with UTC-3 and UTC+10 rollover", () => {
    const dt = Date.UTC(2024, 6, 15, 2, 30, 0) / 1000;

    const utcMinus3 = mapCurrentWeather(
      makeCurrentResponse({ dt, timezone: -3 * HOUR }),
    );
    const utcPlus10 = mapCurrentWeather(
      makeCurrentResponse({ dt, timezone: 10 * HOUR }),
    );

    expect(utcMinus3.date).toBe("Domingo, 14 de Julio");
    expect(utcPlus10.date).toBe("Lunes, 15 de Julio");
  });

  it("converts wind speed from m/s to km/h", () => {
    const response = makeCurrentResponse();
    const data = {
      ...response,
      wind: { ...response.wind, speed: 10 },
    };

    expect(mapCurrentWeather(data).windSpeed).toBe(36);

    const slower = {
      ...response,
      wind: { ...response.wind, speed: 5.5 },
    };
    expect(mapCurrentWeather(slower).windSpeed).toBe(20);
  });

  it("stores visibility in km with one decimal", () => {
    const visibilityValues = [800, 15000, 0].map(
      (visibility) =>
        mapCurrentWeather(makeCurrentResponse({ visibility })).visibility,
    );

    expect(visibilityValues).toEqual([0.8, 15, 0]);
  });

  it("rounds temperatures and falls back to the default emoji (S3)", () => {
    const response = makeCurrentResponse();
    const rounded = mapCurrentWeather({
      ...response,
      main: {
        ...response.main,
        temp: 21.6,
        feels_like: 20.4,
        temp_max: 25.6,
        temp_min: 14.4,
      },
    });

    expect(rounded.temperature).toBe(22);
    expect(rounded.feelsLike).toBe(20);
    expect(rounded.high).toBe(26);
    expect(rounded.low).toBe(14);
    expect(rounded.emoji).toBe("☀️");

    const unknownCode = mapCurrentWeather({
      ...response,
      weather: [
        {
          id: 999,
          main: "Unknown",
          description: "condición desconocida",
          icon: "xx",
        },
      ],
    });
    expect(unknownCode.emoji).toBe("🌡️");
  });
});

describe("mapHourlyForecast", () => {
  it("filters past slots and labels the first future slot as Ahora", () => {
    const now = Date.UTC(2024, 6, 15, 12, 0, 0);
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));
    const nowSeconds = now / 1000;
    const timezone = -3 * HOUR;

    const response = makeForecastResponse({
      timezone,
      list: [
        makeForecastItem({ dt: nowSeconds - HOUR, temp: 10 }),
        makeForecastItem({ dt: nowSeconds, temp: 20 }),
        makeForecastItem({ dt: nowSeconds + 3 * HOUR, temp: 18 }),
      ],
    });

    const hourly = mapHourlyForecast(response);

    expect(hourly).toHaveLength(2);
    expect(hourly[0]).toMatchObject({
      time: "Ahora",
      current: true,
      temp: 20,
    });
    expect(hourly[0].timestamp).toBe(nowSeconds);
    expect(hourly[1]).toMatchObject({
      time: "12:00",
      current: false,
      temp: 18,
    });
  });

  it("returns an empty array for an empty forecast list", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2024, 6, 15, 12, 0, 0)));

    const response = makeForecastResponse({ timezone: -3 * HOUR, list: [] });

    expect(mapHourlyForecast(response)).toEqual([]);
  });
});

describe("mapDailyForecast", () => {
  it("splits groups on city-local midnight, not UTC midnight", () => {
    vi.useFakeTimers();
    const timezone = -3 * HOUR;

    const response = makeForecastResponse({
      timezone,
      list: [
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 15, 20, timezone),
          temp: 10,
        }),
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 15, 23, timezone),
          temp: 20,
        }),
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 16, 1, timezone),
          temp: 15,
        }),
      ],
    });

    const daily = mapDailyForecast(response);

    expect(daily).toHaveLength(2);
    expect(daily[0].date).toBe("Jul 15");
    expect(daily[0].temp).toEqual({ high: 20, low: 10 });
    expect(daily[1].date).toBe("Jul 16");
    expect(daily[1].temp).toEqual({ high: 15, low: 15 });
  });

  it("picks the noon representative by city-local hour", () => {
    vi.useFakeTimers();
    const timezone = -3 * HOUR;

    const response = makeForecastResponse({
      timezone,
      list: [
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 15, 9, timezone),
          temp: 10,
          description: "mañana",
          weatherId: 800,
          icon: "09",
        }),
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 15, 13, timezone),
          temp: 20,
          description: "mediodía",
          weatherId: 801,
          icon: "13",
        }),
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 15, 18, timezone),
          temp: 15,
          description: "noche",
          weatherId: 802,
          icon: "18",
        }),
      ],
    });

    const daily = mapDailyForecast(response);

    expect(daily).toHaveLength(1);
    expect(daily[0]).toMatchObject({
      condition: "mediodía",
      icon: "13",
      emoji: "🌤️",
    });
  });

  it("highlights HOY based on the city-local day", () => {
    const timezone = 10 * HOUR;
    // UTC July 14 20:00 is July 15 06:00 in UTC+10.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2024, 6, 14, 20, 0, 0)));

    const response = makeForecastResponse({
      timezone,
      list: [
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 15, 9, timezone),
          temp: 20,
        }),
        makeForecastItem({
          dt: cityTimestamp(2024, 6, 16, 12, timezone),
          temp: 18,
        }),
      ],
    });

    const daily = mapDailyForecast(response);

    expect(daily).toHaveLength(2);
    expect(daily[0].day).toBe("HOY");
    expect(daily[0].highlighted).toBe(true);
    expect(daily[1].day).toBe("MAR");
    expect(daily[1].highlighted).toBe(false);
  });
});
