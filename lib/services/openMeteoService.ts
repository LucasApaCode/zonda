import { WeatherAPIError } from "./weatherService";
import type { Coordinates } from "../types/weather.types";

/**
 * Error de la API de Open-Meteo.
 * Extiende WeatherAPIError para mantener el manejo de errores existente
 * (código, mensaje y status) y agrega timestamp para el contrato de la UI.
 */
export class OpenMeteoAPIError extends WeatherAPIError {
  public timestamp: number;

  constructor(code: string | number, message: string, status?: number) {
    super(code, message, status);
    this.name = "OpenMeteoAPIError";
    this.timestamp = Date.now();
  }
}

export interface OpenMeteoGeocodingResult {
  id?: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  feature_code?: string;
  country_code?: string;
  timezone?: string;
  population?: number;
  country?: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
}

export interface OpenMeteoGeocodingResponse {
  results?: OpenMeteoGeocodingResult[];
  generationtime_ms?: number;
}

export interface OpenMeteoCurrentWeather {
  time: number;
  interval?: number;
  temperature_2m?: number;
  relative_humidity_2m?: number;
  apparent_temperature?: number;
  is_day?: number;
  precipitation?: number;
  weather_code?: number;
  cloud_cover?: number;
  pressure_msl?: number;
  surface_pressure?: number;
  wind_speed_10m?: number;
  wind_direction_10m?: number;
  wind_gusts_10m?: number;
  visibility?: number;
}

export interface OpenMeteoHourlyData {
  time: number[];
  temperature_2m?: Array<number | null>;
  weather_code?: Array<number | null>;
  precipitation_probability?: Array<number | null>;
  relative_humidity_2m?: Array<number | null>;
  wind_speed_10m?: Array<number | null>;
  uv_index?: Array<number | null>;
}

export interface OpenMeteoDailyData {
  time: number[];
  temperature_2m_max?: Array<number | null>;
  temperature_2m_min?: Array<number | null>;
  weather_code?: Array<number | null>;
  sunrise?: Array<number | null>;
  sunset?: Array<number | null>;
  uv_index_max?: Array<number | null>;
  precipitation_probability_max?: Array<number | null>;
  wind_speed_10m_max?: Array<number | null>;
}

export interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  generationtime_ms?: number;
  utc_offset_seconds?: number;
  timezone?: string;
  timezone_abbreviation?: string;
  elevation?: number;
  current?: OpenMeteoCurrentWeather;
  hourly?: OpenMeteoHourlyData;
  daily?: OpenMeteoDailyData;
}

export interface OpenMeteoAirQualityCurrent {
  time?: number;
  interval?: number;
  us_aqi?: number | null;
  pm10?: number | null;
  pm2_5?: number | null;
  carbon_monoxide?: number | null;
  nitrogen_dioxide?: number | null;
  sulphur_dioxide?: number | null;
  ozone?: number | null;
}

export interface OpenMeteoAirQualityResponse {
  latitude?: number;
  longitude?: number;
  generationtime_ms?: number;
  utc_offset_seconds?: number;
  timezone?: string;
  timezone_abbreviation?: string;
  elevation?: number;
  current?: OpenMeteoAirQualityCurrent;
}

interface OpenMeteoErrorBody {
  error?: boolean;
  reason?: string;
}

const OPEN_METEO_CONFIG = {
  GEOCODING_BASE_URL: "https://geocoding-api.open-meteo.com/v1/search",
  FORECAST_BASE_URL: "https://api.open-meteo.com/v1/forecast",
  AIR_QUALITY_BASE_URL: "https://air-quality-api.open-meteo.com/v1/air-quality",
  DEFAULT_TIMEOUT_MS: 10000,
  CURRENT_VARIABLES: [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "is_day",
    "precipitation",
    "weather_code",
    "cloud_cover",
    "pressure_msl",
    "wind_speed_10m",
    "wind_direction_10m",
    "visibility",
  ],
  HOURLY_VARIABLES: [
    "temperature_2m",
    "weather_code",
    "precipitation_probability",
    "relative_humidity_2m",
    "wind_speed_10m",
    "uv_index",
  ],
  DAILY_VARIABLES: [
    "temperature_2m_max",
    "temperature_2m_min",
    "weather_code",
    "sunrise",
    "sunset",
    "uv_index_max",
    "precipitation_probability_max",
    "wind_speed_10m_max",
  ],
  AIR_QUALITY_VARIABLES: [
    "us_aqi",
    "pm10",
    "pm2_5",
    "carbon_monoxide",
    "nitrogen_dioxide",
    "sulphur_dioxide",
    "ozone",
  ],
} as const;

/**
 * Realiza una petición HTTP con timeout usando AbortSignal.timeout,
 * normalizando timeout, errores de red y respuestas HTTP no exitosas
 * al shape de WeatherAPIError.
 */
export async function fetchWithTimeout(
  url: string,
  timeout: number = OPEN_METEO_CONFIG.DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeout),
    });

    if (!response.ok) {
      const errorData = (await response
        .json()
        .catch(() => ({}))) as OpenMeteoErrorBody;

      throw new OpenMeteoAPIError(
        response.status,
        errorData.reason ||
          `HTTP ${response.status}: ${response.statusText}`,
        response.status,
      );
    }

    return response;
  } catch (error) {
    if (error instanceof WeatherAPIError) {
      throw error;
    }

    const err = error as Error;
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      throw new OpenMeteoAPIError(
        "NETWORK_ERROR",
        `Request timeout after ${timeout}ms`,
      );
    }

    throw new OpenMeteoAPIError(
      "NETWORK_ERROR",
      `Failed to fetch: ${err.message}`,
    );
  }
}

async function fetchJson<T>(url: string, label: string): Promise<T> {
  try {
    const response = await fetchWithTimeout(url);
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof WeatherAPIError) {
      throw error;
    }

    throw new OpenMeteoAPIError(
      "NETWORK_ERROR",
      `Failed to fetch ${label}: ${(error as Error).message}`,
    );
  }
}

function buildUrl(
  baseUrl: string,
  params: Record<string, string | number | undefined>,
): string {
  const url = new URL(baseUrl);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) {
      url.searchParams.append(key, String(value));
    }
  });

  return url.toString();
}

/**
 * Servicio para interactuar con la API pública de Open-Meteo (sin API key).
 */
export class OpenMeteoService {
  /**
   * Buscar ciudades por nombre (Geocoding API)
   */
  static async geocoding(
    query: string,
    count: number = 5,
  ): Promise<OpenMeteoGeocodingResponse> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return { results: [] };
    }

    const url = buildUrl(OPEN_METEO_CONFIG.GEOCODING_BASE_URL, {
      name: trimmed,
      count,
      language: "es",
      format: "json",
    });

    return fetchJson<OpenMeteoGeocodingResponse>(url, "geocoding");
  }

  /**
   * Obtener clima actual, pronóstico horario (5 días) y diario (5 días)
   */
  static async forecast(
    coords: Coordinates,
  ): Promise<OpenMeteoForecastResponse> {
    const url = buildUrl(OPEN_METEO_CONFIG.FORECAST_BASE_URL, {
      latitude: coords.lat,
      longitude: coords.lon,
      timezone: "auto",
      timeformat: "unixtime",
      wind_speed_unit: "kmh",
      current: OPEN_METEO_CONFIG.CURRENT_VARIABLES.join(","),
      hourly: OPEN_METEO_CONFIG.HOURLY_VARIABLES.join(","),
      daily: OPEN_METEO_CONFIG.DAILY_VARIABLES.join(","),
    });

    return fetchJson<OpenMeteoForecastResponse>(url, "forecast");
  }

  /**
   * Obtener calidad del aire (US AQI y contaminantes)
   */
  static async airQuality(
    coords: Coordinates,
  ): Promise<OpenMeteoAirQualityResponse> {
    const url = buildUrl(OPEN_METEO_CONFIG.AIR_QUALITY_BASE_URL, {
      latitude: coords.lat,
      longitude: coords.lon,
      timezone: "auto",
      timeformat: "unixtime",
      current: OPEN_METEO_CONFIG.AIR_QUALITY_VARIABLES.join(","),
    });

    return fetchJson<OpenMeteoAirQualityResponse>(url, "air quality");
  }
}
