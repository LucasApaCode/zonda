import { OPENWEATHER_CONFIG } from "../constants/weather.constants";
import type {
  OpenWeatherCurrentResponse,
  OpenWeatherForecastResponse,
  OpenWeatherAirPollutionResponse,
  OpenWeatherGeocodingResponse,
  Coordinates,
} from "../types/weather.types";

/**
 * Clase de error personalizada para errores de la API
 */
export class WeatherAPIError extends Error {
  constructor(
    public code: string | number,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "WeatherAPIError";
  }
}

/**
 * Opciones de configuración para las peticiones
 */
interface FetchOptions {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

/**
 * Función auxiliar para hacer peticiones con timeout y reintentos
 */
async function fetchWithRetry(
  url: string,
  options: FetchOptions = {},
): Promise<Response> {
  const { timeout = 10000, retries = 2, retryDelay = 1000 } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url, {
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok || (response.status >= 400 && response.status < 500)) {
        return response;
      }

      lastError = new Error(`HTTP ${response.status}: ${response.statusText}`);
    } catch (error) {
      lastError = error as Error;

      if (lastError.name === "AbortError") {
        lastError = new Error(`Request timeout after ${timeout}ms`);
      }
    }

    if (attempt < retries) {
      await new Promise((resolve) =>
        setTimeout(resolve, retryDelay * (attempt + 1)),
      );
      console.log(`[WeatherService] Retry attempt ${attempt + 1}/${retries}`);
    }
  }

  throw lastError || new Error("Request failed after retries");
}

/**
 * Construir URL con parámetros
 */
function buildURL(
  endpoint: string,
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const fullUrl = `${OPENWEATHER_CONFIG.BASE_URL}${endpoint}`;
  const url = new URL(fullUrl);

  Object.entries(OPENWEATHER_CONFIG.DEFAULT_PARAMS).forEach(([key, value]) => {
    url.searchParams.append(key, String(value));
  });

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });

  url.searchParams.append("appid", OPENWEATHER_CONFIG.API_KEY);

  if (process.env.NODE_ENV === "development") {
    const logUrl = new URL(url.toString());
    logUrl.searchParams.set("appid", "REDACTED");
    console.log("[WeatherService] Request URL:", logUrl.toString());
  }

  return url.toString();
}

/**
 * Servicio principal para interactuar con OpenWeatherMap API
 */
export class WeatherService {
  /**
   * Obtener clima actual
   */
  static async getCurrentWeather(
    coords: Coordinates,
  ): Promise<OpenWeatherCurrentResponse> {
    const url = buildURL(OPENWEATHER_CONFIG.ENDPOINTS.CURRENT, {
      lat: coords.lat,
      lon: coords.lon,
    });

    try {
      const response = await fetchWithRetry(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new WeatherAPIError(
          errorData.cod || response.status,
          errorData.message ||
            `HTTP ${response.status}: ${response.statusText}`,
          response.status,
        );
      }

      const data: OpenWeatherCurrentResponse = await response.json();
      return data;
    } catch (error) {
      if (error instanceof WeatherAPIError) {
        throw error;
      }
      throw new WeatherAPIError(
        "NETWORK_ERROR",
        `Failed to fetch current weather: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Obtener pronóstico de 5 días (cada 3 horas)
   */
  static async getForecast(
    coords: Coordinates,
  ): Promise<OpenWeatherForecastResponse> {
    const url = buildURL(OPENWEATHER_CONFIG.ENDPOINTS.FORECAST, {
      lat: coords.lat,
      lon: coords.lon,
    });

    try {
      const response = await fetchWithRetry(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new WeatherAPIError(
          errorData.cod || response.status,
          errorData.message ||
            `HTTP ${response.status}: ${response.statusText}`,
          response.status,
        );
      }

      const data: OpenWeatherForecastResponse = await response.json();
      return data;
    } catch (error) {
      if (error instanceof WeatherAPIError) {
        throw error;
      }
      throw new WeatherAPIError(
        "NETWORK_ERROR",
        `Failed to fetch forecast: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Obtener calidad del aire
   */
  static async getAirPollution(
    coords: Coordinates,
  ): Promise<OpenWeatherAirPollutionResponse> {
    const url = buildURL(OPENWEATHER_CONFIG.ENDPOINTS.AIR_POLLUTION, {
      lat: coords.lat,
      lon: coords.lon,
    });

    try {
      const response = await fetchWithRetry(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new WeatherAPIError(
          errorData.cod || response.status,
          errorData.message ||
            `HTTP ${response.status}: ${response.statusText}`,
          response.status,
        );
      }

      const data: OpenWeatherAirPollutionResponse = await response.json();
      return data;
    } catch (error) {
      if (error instanceof WeatherAPIError) {
        throw error;
      }
      throw new WeatherAPIError(
        "NETWORK_ERROR",
        `Failed to fetch air pollution: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Validar que la API key esté configurada
   */
  static validateAPIKey(): void {
    if (!OPENWEATHER_CONFIG.API_KEY) {
      throw new WeatherAPIError(
        "CONFIG_ERROR",
        "OpenWeatherMap API key is not configured. Please add OPENWEATHER_API_KEY to .env.local",
      );
    }
  }

  /**
   * Buscar ciudades por nombre (Geocoding API)
   */
  static async searchCities(
    query: string,
    limit: number = 5,
  ): Promise<OpenWeatherGeocodingResponse[]> {
    if (!query || query.trim().length < 2) {
      return [];
    }

    const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=${limit}&appid=${OPENWEATHER_CONFIG.API_KEY}`;

    try {
      const response = await fetchWithRetry(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new WeatherAPIError(
          errorData.cod || response.status,
          errorData.message ||
            `HTTP ${response.status}: ${response.statusText}`,
          response.status,
        );
      }

      const data: OpenWeatherGeocodingResponse[] = await response.json();
      return data;
    } catch (error) {
      if (error instanceof WeatherAPIError) {
        throw error;
      }
      throw new WeatherAPIError(
        "NETWORK_ERROR",
        `Failed to search cities: ${(error as Error).message}`,
      );
    }
  }
}

/**
 * Función auxiliar para manejar errores de manera consistente
 */
export function handleWeatherError(error: unknown): {
  code: string | number;
  message: string;
  userMessage: string;
} {
  if (error instanceof WeatherAPIError) {
    let userMessage = "No se pudo obtener los datos del clima.";

    switch (error.code) {
      case 401:
        userMessage = "API key inválida. Contacta al administrador.";
        break;
      case 404:
        userMessage = "Ubicación no encontrada.";
        break;
      case 429:
        userMessage = "Límite de solicitudes excedido. Intenta más tarde.";
        break;
      case "NETWORK_ERROR":
        userMessage = "Error de conexión. Verifica tu internet.";
        break;
      case "CONFIG_ERROR":
        userMessage = "Error de configuración. Contacta al administrador.";
        break;
    }

    return {
      code: error.code,
      message: error.message,
      userMessage,
    };
  }

  return {
    code: "UNKNOWN_ERROR",
    message: (error as Error).message || "Unknown error",
    userMessage: "Ocurrió un error inesperado. Intenta de nuevo.",
  };
}
