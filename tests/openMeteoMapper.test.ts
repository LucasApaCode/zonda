import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyLocationMeta,
  mapAirQuality,
  mapCityResults,
  mapCurrentWeather,
  mapForecastData,
  mapUVIndex,
  mapWmoCode,
} from "@/lib/utils/openMeteoMapper";
import {
  OpenMeteoAPIError,
  OpenMeteoService,
  fetchWithTimeout,
  type OpenMeteoAirQualityResponse,
  type OpenMeteoForecastResponse,
  type OpenMeteoGeocodingResponse,
} from "@/lib/services/openMeteoService";
import { WeatherAPIError } from "@/lib/services/weatherService";

const HOUR = 3600;
const OFFSET = -3 * HOUR;

/**
 * Timestamp UTC (segundos) para una hora local de la ciudad.
 */
function cityTimestamp(
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
  minute: number,
  timezoneOffsetSeconds: number,
): number {
  return (
    Date.UTC(year, monthIndex, day, hour, minute, 0) / 1000 -
    timezoneOffsetSeconds
  );
}

function at(day: number, hour: number, minute = 0): number {
  return cityTimestamp(2024, 6, day, hour, minute, OFFSET);
}

function makeForecast(
  overrides: Partial<OpenMeteoForecastResponse> = {},
): OpenMeteoForecastResponse {
  return {
    latitude: -33.4489,
    longitude: -70.6693,
    utc_offset_seconds: OFFSET,
    timezone: "America/Santiago",
    timezone_abbreviation: "GMT-3",
    current: {
      time: at(15, 13),
      temperature_2m: 21.6,
      relative_humidity_2m: 55,
      apparent_temperature: 20.4,
      is_day: 1,
      precipitation: 0,
      weather_code: 0,
      cloud_cover: 12,
      pressure_msl: 1013.4,
      wind_speed_10m: 10.4,
      wind_direction_10m: 180,
      visibility: 15000,
    },
    hourly: {
      time: [at(15, 12), at(15, 13)],
      temperature_2m: [20.4, 21.6],
      weather_code: [0, 61],
      precipitation_probability: [10, 40],
      relative_humidity_2m: [50, 55],
      wind_speed_10m: [8.4, 9.6],
      uv_index: [3.2, 4.5],
    },
    daily: {
      time: [at(15, 0), at(16, 0)],
      temperature_2m_max: [25.6, 22.2],
      temperature_2m_min: [14.4, 12.6],
      weather_code: [0, 2],
      sunrise: [at(15, 7, 45), at(16, 7, 46)],
      sunset: [at(15, 18, 20), at(16, 18, 21)],
      uv_index_max: [7.95, 5.2],
      precipitation_probability_max: [0, 10],
      wind_speed_10m_max: [10.4, 12.6],
    },
    ...overrides,
  };
}

function makeAirQuality(
  overrides: Partial<OpenMeteoAirQualityResponse> = {},
): OpenMeteoAirQualityResponse {
  return {
    latitude: -33.399998,
    longitude: -70.7,
    utc_offset_seconds: OFFSET,
    timezone: "America/Santiago",
    current: {
      time: 1700000000,
      us_aqi: 65,
      pm10: 16.8,
      pm2_5: 13.7,
      carbon_monoxide: 237.4,
      nitrogen_dioxide: 7.9,
      sulphur_dioxide: 25.9,
      ozone: 104.2,
    },
    ...overrides,
  };
}

function makeGeocoding(
  overrides: Partial<OpenMeteoGeocodingResponse> = {},
): OpenMeteoGeocodingResponse {
  return {
    results: [
      {
        id: 3871336,
        name: "Santiago de Chile",
        latitude: -33.45694,
        longitude: -70.64827,
        country: "Chile",
        admin1: "Región Metropolitana de Santiago de Chile",
      },
      {
        id: 4164138,
        name: "Miami",
        latitude: 25.77427,
        longitude: -80.19366,
        country: "Estados Unidos",
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("mapWmoCode", () => {
  it("maps WMO codes to Spanish descriptions, OWM-compatible codes and emojis", () => {
    expect(mapWmoCode(0)).toMatchObject({
      condition: "cielo despejado",
      conditionCode: 800,
      emoji: "☀️",
    });
    expect(mapWmoCode(3)).toMatchObject({
      condition: "nublado",
      conditionCode: 804,
      emoji: "☁️",
    });
    expect(mapWmoCode(45)).toMatchObject({
      condition: "niebla",
      conditionCode: 741,
      emoji: "🌫️",
    });
    expect(mapWmoCode(61)).toMatchObject({
      condition: "lluvia ligera",
      conditionCode: 500,
      emoji: "🌧️",
    });
    expect(mapWmoCode(71)).toMatchObject({
      condition: "nieve ligera",
      conditionCode: 600,
      emoji: "❄️",
    });
    expect(mapWmoCode(95)).toMatchObject({
      condition: "tormenta eléctrica",
      conditionCode: 200,
      emoji: "⛈️",
    });
  });

  it("keeps rain-compatible numeric codes in the 2xx-5xx range", () => {
    const rainyCodes = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
    for (const wmo of rainyCodes) {
      const mapped = mapWmoCode(wmo);
      expect(mapped.conditionCode).toBeGreaterThanOrEqual(200);
      expect(mapped.conditionCode).toBeLessThan(600);
    }
  });

  it("derives day/night icons and falls back for unknown or missing codes", () => {
    expect(mapWmoCode(0, true).icon).toBe("01d");
    expect(mapWmoCode(0, false).icon).toBe("01n");
    expect(mapWmoCode(61, false).icon).toBe("10n");

    expect(mapWmoCode(undefined)).toMatchObject({
      condition: "condición desconocida",
      conditionCode: 999,
      emoji: "🌡️",
    });
    expect(mapWmoCode(1234)).toMatchObject({
      condition: "condición desconocida",
      conditionCode: 999,
      emoji: "🌡️",
    });
  });
});

describe("mapCurrentWeather", () => {
  it("maps current conditions with city-local date, km/h wind and km visibility", () => {
    const weather = mapCurrentWeather(makeForecast(), {
      name: "Santiago",
      country: "Chile",
    });

    expect(weather).toEqual({
      location: "Santiago",
      country: "Chile",
      temperature: 22,
      condition: "cielo despejado",
      conditionCode: 800,
      emoji: "☀️",
      feelsLike: 20,
      high: 26,
      low: 14,
      humidity: 55,
      windSpeed: 10,
      windDirection: 180,
      pressure: 1013,
      visibility: 15,
      cloudiness: 12,
      sunrise: at(15, 7, 45),
      sunset: at(15, 18, 20),
      date: "Lunes, 15 de Julio",
      timestamp: at(15, 13),
      timezone: OFFSET,
    });
  });

  it("uses timezone city as location fallback and formats date in city timezone", () => {
    const offset = 10 * HOUR;
    const forecast = makeForecast({
      utc_offset_seconds: offset,
      timezone: "Australia/Sydney",
      current: {
        time: Date.UTC(2024, 6, 15, 2, 30, 0) / 1000,
        temperature_2m: 12.4,
        weather_code: 3,
      },
      daily: {
        time: [Date.UTC(2024, 6, 14, 14, 0, 0) / 1000],
        temperature_2m_max: [18.6],
        temperature_2m_min: [9.4],
        weather_code: [3],
        sunrise: [1],
        sunset: [2],
        uv_index_max: [3],
        precipitation_probability_max: [0],
        wind_speed_10m_max: [5],
      },
      hourly: undefined,
    });

    const weather = mapCurrentWeather(forecast);

    expect(weather.location).toBe("Sydney");
    expect(weather.country).toBe("");
    expect(weather.date).toBe("Lunes, 15 de Julio");
    expect(weather.temperature).toBe(12);
    expect(weather.high).toBe(19);
    expect(weather.low).toBe(9);
    expect(weather.visibility).toBe(10);
  });

  it("handles missing current and daily data defensively", () => {
    const forecast = makeForecast({
      current: undefined,
      daily: undefined,
      hourly: undefined,
    });

    expect(() => mapCurrentWeather(forecast)).not.toThrow();
    expect(mapCurrentWeather(forecast)).toMatchObject({
      temperature: 0,
      feelsLike: 0,
      high: 0,
      low: 0,
      humidity: 0,
      windSpeed: 0,
      windDirection: 0,
      pressure: 0,
      visibility: 10,
      cloudiness: 0,
      sunrise: 0,
      sunset: 0,
      timestamp: 0,
      timezone: OFFSET,
    });
  });
});

describe("mapForecastData hourly", () => {
  it("labels the first upcoming slot as Ahora and formats later hours in city time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2024, 6, 15, 15, 0, 0)));

    const hourlyTimes = [
      at(15, 10),
      at(15, 11),
      at(15, 12),
      at(15, 13),
      at(15, 14),
    ];
    const forecast = makeForecast({
      hourly: {
        time: hourlyTimes,
        temperature_2m: [10, 11, 20.4, 21.6, 22.2],
        weather_code: [0, 0, 0, 61, 3],
        precipitation_probability: [0, 0, 30, 40, 10],
        relative_humidity_2m: [50, 50, 55, 60, 65],
        wind_speed_10m: [5, 5, 8.4, 9.6, 10],
        uv_index: [1, 2, 3.2, 4.5, 5],
      },
    });

    const data = mapForecastData(forecast, {
      name: "Santiago",
      country: "Chile",
    });

    expect(data.location).toBe("Santiago");
    expect(data.country).toBe("Chile");
    expect(data.timezone).toBe(OFFSET);
    expect(data.hourly).toHaveLength(3);
    expect(data.hourly[0]).toMatchObject({
      time: "Ahora",
      current: true,
      temp: 20,
      condition: "cielo despejado",
      emoji: "☀️",
      precipitation: 30,
      timestamp: at(15, 12),
    });
    expect(data.hourly[0].icon).toBe("01d");
    expect(data.hourly[1]).toMatchObject({
      time: "13:00",
      current: false,
      temp: 22,
      condition: "lluvia ligera",
      emoji: "🌧️",
      precipitation: 40,
      timestamp: at(15, 13),
    });
    expect(data.hourly[2]).toMatchObject({
      time: "14:00",
      current: false,
      temp: 22,
      condition: "nublado",
      emoji: "☁️",
      precipitation: 10,
    });
  });

  it("limits hourly to 9 slots and returns empty without hourly data", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2024, 6, 15, 15, 0, 0)));

    const times = Array.from({ length: 12 }, (_, index) => at(15, 12) + index * HOUR);
    const forecast = makeForecast({
      hourly: {
        time: times,
        temperature_2m: times.map((_, index) => 15 + index),
        weather_code: times.map(() => 0),
        precipitation_probability: times.map(() => 0),
        relative_humidity_2m: times.map(() => 50),
        wind_speed_10m: times.map(() => 5),
        uv_index: times.map(() => 1),
      },
    });

    const data = mapForecastData(forecast);

    expect(data.hourly).toHaveLength(9);
    expect(data.hourly[0].time).toBe("Ahora");
    expect(data.hourly[8].time).toBe("20:00");
    expect(
      mapForecastData(makeForecast({ hourly: undefined })).hourly,
    ).toEqual([]);
  });
});

describe("mapForecastData daily", () => {
  it("groups hourly humidity on city-local days and maps 5 daily entries", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2024, 6, 15, 15, 0, 0)));

    const hourlyTimes = [
      at(15, 12),
      at(15, 23),
      at(16, 12),
      at(17, 12),
      at(18, 12),
      at(19, 12),
    ];
    const forecast = makeForecast({
      hourly: {
        time: hourlyTimes,
        temperature_2m: [20, 15, 18, 19, 20, 21],
        weather_code: [0, 0, 2, 61, 95, 3],
        precipitation_probability: [10, 20, 30, 40, 50, 60],
        relative_humidity_2m: [60, 40, 70, 80, 90, 50],
        wind_speed_10m: [5, 5, 6, 7, 8, 9],
        uv_index: [3, 0, 3, 4, 5, 6],
      },
      daily: {
        time: [at(15, 0), at(16, 0), at(17, 0), at(18, 0), at(19, 0), at(20, 0)],
        temperature_2m_max: [25.6, 22.2, 19.9, 21.1, 23.6, 30],
        temperature_2m_min: [14.4, 12.6, 10.1, 11.4, 13.6, 20],
        weather_code: [0, 2, 61, 95, 3, 1],
        sunrise: [at(15, 7), at(16, 7), at(17, 7), at(18, 7), at(19, 7), at(20, 7)],
        sunset: [at(15, 18), at(16, 18), at(17, 18), at(18, 18), at(19, 18), at(20, 18)],
        uv_index_max: [7.95, 5.2, 4.1, 3.3, 6.6, 8.8],
        precipitation_probability_max: [0, 10, 80, 60, 20, 0],
        wind_speed_10m_max: [10.4, 12.6, 18.2, 22.1, 9.8, 5],
      },
    });

    const data = mapForecastData(forecast);

    expect(data.daily).toHaveLength(5);
    expect(data.daily[0]).toMatchObject({
      day: "HOY",
      date: "Jul 15",
      temp: { high: 26, low: 14 },
      condition: "cielo despejado",
      emoji: "☀️",
      icon: "01d",
      precipitation: 0,
      humidity: 50,
      windSpeed: 10,
      timestamp: at(15, 0),
      highlighted: true,
    });
    expect(data.daily[1]).toMatchObject({
      day: "MAR",
      date: "Jul 16",
      temp: { high: 22, low: 13 },
      condition: "parcialmente nublado",
      emoji: "⛅",
      precipitation: 10,
      humidity: 70,
      windSpeed: 13,
      highlighted: false,
    });
    expect(data.daily[2]).toMatchObject({
      day: "MIÉ",
      condition: "lluvia ligera",
      emoji: "🌧️",
      humidity: 80,
      windSpeed: 18,
    });
    expect(data.daily[4]).toMatchObject({
      day: "VIE",
      condition: "nublado",
      emoji: "☁️",
      humidity: 50,
      windSpeed: 10,
    });
  });

  it("falls back to grouping hourly slots when daily data is missing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2024, 6, 15, 15, 0, 0)));

    const forecast = makeForecast({
      daily: undefined,
      hourly: {
        time: [at(15, 9), at(15, 13), at(15, 18), at(16, 13)],
        temperature_2m: [10, 20, 15, 18],
        weather_code: [1, 2, 3, 61],
        precipitation_probability: [0, 10, 20, 30],
        relative_humidity_2m: [50, 60, 70, 80],
        wind_speed_10m: [5, 10, 15, 20],
        uv_index: [1, 2, 3, 4],
      },
    });

    const data = mapForecastData(forecast);

    expect(data.daily).toHaveLength(2);
    expect(data.daily[0]).toMatchObject({
      day: "HOY",
      date: "Jul 15",
      temp: { high: 20, low: 10 },
      condition: "parcialmente nublado",
      precipitation: 20,
      humidity: 60,
      windSpeed: 10,
      timestamp: at(15, 9),
      highlighted: true,
    });
    expect(data.daily[1]).toMatchObject({
      day: "MAR",
      date: "Jul 16",
      temp: { high: 18, low: 18 },
      precipitation: 30,
      humidity: 80,
      windSpeed: 20,
    });
  });
});

describe("mapAirQuality", () => {
  it("maps US AQI value, status and primary pollutant from components", () => {
    const aqi = mapAirQuality(makeAirQuality());

    expect(aqi).toEqual({
      value: 65,
      status: "BUENA",
      pollutant: "Ozono",
      components: {
        co: 237,
        no2: 8,
        o3: 104,
        pm2_5: 14,
        pm10: 17,
      },
      timestamp: 1700000000,
    });
  });

  it("uses AQI category boundaries for status", () => {
    expect(
      mapAirQuality(
        makeAirQuality({
          current: { us_aqi: 45, pm2_5: 35, pm10: 10 },
        }),
      ),
    ).toMatchObject({ value: 45, status: "EXCELENTE", pollutant: "PM2.5" });

    expect(
      mapAirQuality(
        makeAirQuality({
          current: { us_aqi: 160, ozone: 100, pm2_5: 10 },
        }),
      ),
    ).toMatchObject({ value: 160, status: "MALA", pollutant: "Ozono" });
  });

  it("handles missing current and components defensively", () => {
    const aqi = mapAirQuality(makeAirQuality({ current: undefined }));

    expect(aqi).toEqual({
      value: 0,
      status: "EXCELENTE",
      pollutant: "PM2.5",
      components: {
        co: 0,
        no2: 0,
        o3: 0,
        pm2_5: 0,
        pm10: 0,
      },
      timestamp: 0,
    });
  });
});

describe("mapUVIndex", () => {
  it("picks the current hour uv_index and today's daily max without approximation", () => {
    const forecast = makeForecast({
      current: undefined,
      hourly: {
        time: [at(15, 11), at(15, 12), at(15, 13), at(15, 14)],
        temperature_2m: [18, 19, 20, 21],
        weather_code: [0, 0, 0, 0],
        precipitation_probability: [0, 0, 0, 0],
        relative_humidity_2m: [50, 50, 50, 50],
        wind_speed_10m: [5, 5, 5, 5],
        uv_index: [2.0, 4.5, 6.2, 10.5],
      },
      daily: {
        time: [at(15, 0), at(16, 0)],
        temperature_2m_max: [25, 22],
        temperature_2m_min: [14, 12],
        weather_code: [0, 2],
        sunrise: [at(15, 7), at(16, 7)],
        sunset: [at(15, 18), at(16, 18)],
        uv_index_max: [9.6, 11.2],
        precipitation_probability_max: [0, 0],
        wind_speed_10m_max: [10, 12],
      },
    });

    const uv = mapUVIndex(forecast, at(15, 13, 20));

    expect(uv).toEqual({
      value: 6.2,
      level: "Alto",
      maxValue: 9.6,
      recommendation:
        "Usa protector solar SPF 30+. Busca sombra durante las horas del mediodía.",
      timestamp: at(15, 13) * 1000,
      isApproximation: false,
    });
  });

  it("maps every UV level with the existing copy", () => {
    const cases: Array<[number, string, string]> = [
      [0, "Bajo", "Puedes permanecer en el exterior de forma segura."],
      [2.9, "Bajo", "Puedes permanecer en el exterior de forma segura."],
      [
        3,
        "Moderado",
        "Riesgo moderado de daño por exposición solar sin protección.",
      ],
      [
        5.9,
        "Moderado",
        "Riesgo moderado de daño por exposición solar sin protección.",
      ],
      [
        6,
        "Alto",
        "Usa protector solar SPF 30+. Busca sombra durante las horas del mediodía.",
      ],
      [
        7.9,
        "Alto",
        "Usa protector solar SPF 30+. Busca sombra durante las horas del mediodía.",
      ],
      [
        8,
        "Muy Alto",
        "Protección extra requerida. Usa SPF 50+, ropa protectora y evita el sol del mediodía.",
      ],
      [
        10.9,
        "Muy Alto",
        "Protección extra requerida. Usa SPF 50+, ropa protectora y evita el sol del mediodía.",
      ],
      [
        11,
        "Extremo",
        "Riesgo extremo. Evita la exposición solar entre 10 AM y 4 PM. Protección máxima necesaria.",
      ],
    ];

    for (const [value, level, recommendation] of cases) {
      const forecast = makeForecast({
        current: undefined,
        hourly: {
          time: [at(15, 12)],
          temperature_2m: [20],
          weather_code: [0],
          precipitation_probability: [0],
          relative_humidity_2m: [50],
          wind_speed_10m: [5],
          uv_index: [value],
        },
        daily: {
          time: [at(15, 0)],
          temperature_2m_max: [25],
          temperature_2m_min: [14],
          weather_code: [0],
          sunrise: [at(15, 7)],
          sunset: [at(15, 18)],
          uv_index_max: [value],
          precipitation_probability_max: [0],
          wind_speed_10m_max: [10],
        },
      });

      expect(mapUVIndex(forecast, at(15, 12))).toMatchObject({
        value,
        level,
        recommendation,
        maxValue: value,
        isApproximation: false,
      });
    }
  });

  it("handles missing hourly and daily arrays defensively", () => {
    const forecast = makeForecast({
      current: undefined,
      hourly: undefined,
      daily: undefined,
    });

    expect(mapUVIndex(forecast, at(15, 12))).toEqual({
      value: 0,
      level: "Bajo",
      maxValue: 0,
      recommendation: "Puedes permanecer en el exterior de forma segura.",
      timestamp: at(15, 12) * 1000,
      isApproximation: false,
    });
  });
});

describe("mapCityResults", () => {
  it("maps geocoding results with Name, Admin1, Country display format", () => {
    const results = mapCityResults(makeGeocoding());

    expect(results).toEqual([
      {
        name: "Santiago de Chile",
        country: "Chile",
        state: "Región Metropolitana de Santiago de Chile",
        lat: -33.45694,
        lon: -70.64827,
        displayName:
          "Santiago de Chile, Región Metropolitana de Santiago de Chile, Chile",
      },
      {
        name: "Miami",
        country: "Estados Unidos",
        lat: 25.77427,
        lon: -80.19366,
        displayName: "Miami, Estados Unidos",
      },
    ]);
  });

  it("returns an empty array without results and skips invalid entries", () => {
    expect(mapCityResults(makeGeocoding({ results: undefined }))).toEqual([]);
    expect(
      mapCityResults(
        makeGeocoding({
          results: [
            {
              name: "Sin coordenadas",
              latitude: Number.NaN,
              longitude: 10,
              country: "Chile",
            },
            {
              name: "Lima",
              latitude: -12.0464,
              longitude: -77.0428,
              country: "Perú",
            },
          ],
        }),
      ),
    ).toEqual([
      {
        name: "Lima",
        country: "Perú",
        lat: -12.0464,
        lon: -77.0428,
        displayName: "Lima, Perú",
      },
    ]);
  });
});

describe("OpenMeteoService", () => {
  function mockFetchJson(payload: unknown): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("requests geocoding with Spanish language and JSON format, without an API key", async () => {
    const geocoding = makeGeocoding();
    const fetchMock = mockFetchJson(geocoding);

    const result = await OpenMeteoService.geocoding("Santiago", 3);

    expect(result).toEqual(geocoding);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);

    expect(parsed.origin).toBe("https://geocoding-api.open-meteo.com");
    expect(parsed.pathname).toBe("/v1/search");
    expect(parsed.searchParams.get("name")).toBe("Santiago");
    expect(parsed.searchParams.get("count")).toBe("3");
    expect(parsed.searchParams.get("language")).toBe("es");
    expect(parsed.searchParams.get("format")).toBe("json");
    expect(parsed.searchParams.has("appid")).toBe(false);
    expect(parsed.searchParams.has("apikey")).toBe(false);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("requests forecast with auto timezone, unixtime, km/h wind and required variables", async () => {
    const forecast = makeForecast();
    const fetchMock = mockFetchJson(forecast);

    const result = await OpenMeteoService.forecast({ lat: -33.4489, lon: -70.6693 });

    expect(result).toEqual(forecast);
    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);

    expect(parsed.origin).toBe("https://api.open-meteo.com");
    expect(parsed.pathname).toBe("/v1/forecast");
    expect(parsed.searchParams.get("latitude")).toBe("-33.4489");
    expect(parsed.searchParams.get("longitude")).toBe("-70.6693");
    expect(parsed.searchParams.get("timezone")).toBe("auto");
    expect(parsed.searchParams.get("timeformat")).toBe("unixtime");
    expect(parsed.searchParams.get("wind_speed_unit")).toBe("kmh");

    const current = new Set(
      (parsed.searchParams.get("current") ?? "").split(","),
    );
    for (const variable of [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "cloud_cover",
      "pressure_msl",
      "wind_speed_10m",
      "wind_direction_10m",
    ]) {
      expect(current.has(variable)).toBe(true);
    }

    const hourly = new Set(
      (parsed.searchParams.get("hourly") ?? "").split(","),
    );
    for (const variable of [
      "temperature_2m",
      "weather_code",
      "precipitation_probability",
      "relative_humidity_2m",
      "wind_speed_10m",
      "uv_index",
    ]) {
      expect(hourly.has(variable)).toBe(true);
    }

    const daily = new Set((parsed.searchParams.get("daily") ?? "").split(","));
    for (const variable of [
      "temperature_2m_max",
      "temperature_2m_min",
      "weather_code",
      "sunrise",
      "sunset",
      "uv_index_max",
      "precipitation_probability_max",
      "wind_speed_10m_max",
    ]) {
      expect(daily.has(variable)).toBe(true);
    }
    expect(parsed.searchParams.has("appid")).toBe(false);
  });

  it("requests air quality with the US AQI and requested pollutants", async () => {
    const airQuality = makeAirQuality();
    const fetchMock = mockFetchJson(airQuality);

    const result = await OpenMeteoService.airQuality({
      lat: -33.4489,
      lon: -70.6693,
    });

    expect(result).toEqual(airQuality);
    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);

    expect(parsed.origin).toBe("https://air-quality-api.open-meteo.com");
    expect(parsed.pathname).toBe("/v1/air-quality");
    expect(parsed.searchParams.get("timezone")).toBe("auto");
    expect(parsed.searchParams.get("timeformat")).toBe("unixtime");

    const current = new Set(
      (parsed.searchParams.get("current") ?? "").split(","),
    );
    for (const variable of [
      "us_aqi",
      "pm10",
      "pm2_5",
      "carbon_monoxide",
      "nitrogen_dioxide",
      "sulphur_dioxide",
      "ozone",
    ]) {
      expect(current.has(variable)).toBe(true);
    }
  });

  it("returns an empty geocoding result for short queries without fetching", async () => {
    const fetchMock = mockFetchJson({});

    await expect(OpenMeteoService.geocoding("S")).resolves.toEqual({
      results: [],
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("normalizes HTTP errors to WeatherAPIError shape with upstream reason", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: true,
            reason: "Daily API request limit exceeded",
          }),
          {
            status: 429,
            statusText: "Too Many Requests",
            headers: { "Content-Type": "application/json" },
          },
        ),
      ),
    );

    const error = await OpenMeteoService.forecast({
      lat: -33.4489,
      lon: -70.6693,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(WeatherAPIError);
    expect(error).toBeInstanceOf(OpenMeteoAPIError);
    expect(error).toMatchObject({
      code: 429,
      message: "Daily API request limit exceeded",
      status: 429,
    });
  });

  it("normalizes timeout errors to NETWORK_ERROR", async () => {
    const timeoutError = new Error("The operation timed out");
    timeoutError.name = "TimeoutError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeoutError));

    const error = await fetchWithTimeout("https://example.test", 5000).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(WeatherAPIError);
    expect(error).toBeInstanceOf(OpenMeteoAPIError);
    expect(error).toMatchObject({
      code: "NETWORK_ERROR",
      message: "Request timeout after 5000ms",
    });
  });
});

describe("applyLocationMeta", () => {
  it("applies name and country over a cached base without mutating it", () => {
    const base = { location: "Santiago", country: "" };
    const applied = applyLocationMeta(base, "Lima", "PE");
    expect(applied).toEqual({ location: "Lima", country: "PE" });
    expect(base).toEqual({ location: "Santiago", country: "" });
    expect(applyLocationMeta(base, undefined, " ")).toBe(base);
  });
});
