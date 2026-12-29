/**
 * ============================================
 * TIPOS DE RESPUESTA DE OPENWEATHERMAP API
 * ============================================
 */

/**
 * Respuesta de Geocoding API
 * GET /geo/1.0/direct
 */
export interface OpenWeatherGeocodingResponse {
  name: string;
  local_names?: Record<string, string>;
  lat: number;
  lon: number;
  country: string;
  state?: string;
}

/**
 * Resultado de búsqueda de ciudad para la UI
 */
export interface CitySearchResult {
  name: string;
  country: string;
  state?: string;
  lat: number;
  lon: number;
  displayName: string;
}

/**
 * Respuesta de Current Weather API
 * GET /data/2.5/weather
 */
export interface OpenWeatherCurrentResponse {
  coord: {
    lon: number;
    lat: number;
  };
  weather: Array<{
    id: number;
    main: string;
    description: string;
    icon: string;
  }>;
  base: string;
  main: {
    temp: number;
    feels_like: number;
    temp_min: number;
    temp_max: number;
    pressure: number;
    humidity: number;
    sea_level?: number;
    grnd_level?: number;
  };
  visibility: number;
  wind: {
    speed: number;
    deg: number;
    gust?: number;
  };
  clouds: {
    all: number;
  };
  rain?: {
    "1h"?: number;
    "3h"?: number;
  };
  snow?: {
    "1h"?: number;
    "3h"?: number;
  };
  dt: number;
  sys: {
    type?: number;
    id?: number;
    country: string;
    sunrise: number;
    sunset: number;
  };
  timezone: number;
  id: number;
  name: string;
  cod: number;
}

/**
 * Respuesta de 5 Day / 3 Hour Forecast API
 * GET /data/2.5/forecast
 */
export interface OpenWeatherForecastResponse {
  cod: string;
  message: number;
  cnt: number;
  list: Array<{
    dt: number;
    main: {
      temp: number;
      feels_like: number;
      temp_min: number;
      temp_max: number;
      pressure: number;
      sea_level: number;
      grnd_level: number;
      humidity: number;
      temp_kf: number;
    };
    weather: Array<{
      id: number;
      main: string;
      description: string;
      icon: string;
    }>;
    clouds: {
      all: number;
    };
    wind: {
      speed: number;
      deg: number;
      gust?: number;
    };
    visibility: number;
    pop: number;
    rain?: {
      "3h": number;
    };
    snow?: {
      "3h": number;
    };
    sys: {
      pod: string;
    };
    dt_txt: string;
  }>;
  city: {
    id: number;
    name: string;
    coord: {
      lat: number;
      lon: number;
    };
    country: string;
    population: number;
    timezone: number;
    sunrise: number;
    sunset: number;
  };
}

/**
 * Respuesta de Air Pollution API
 * GET /data/2.5/air_pollution
 */
export interface OpenWeatherAirPollutionResponse {
  coord: {
    lon: number;
    lat: number;
  };
  list: Array<{
    main: {
      aqi: number;
    };
    components: {
      co: number;
      no: number;
      no2: number;
      o3: number;
      so2: number;
      pm2_5: number;
      pm10: number;
      nh3: number;
    };
    dt: number;
  }>;
}

/**
 * Respuesta de One Call API 2.5 (UV Index)
 * GET /data/2.5/onecall
 */
export interface OpenWeatherOneCallResponse {
  lat: number;
  lon: number;
  timezone: string;
  timezone_offset: number;
  current: {
    dt: number;
    sunrise: number;
    sunset: number;
    temp: number;
    feels_like: number;
    pressure: number;
    humidity: number;
    dew_point: number;
    uvi: number;
    clouds: number;
    visibility: number;
    wind_speed: number;
    wind_deg: number;
    weather: Array<{
      id: number;
      main: string;
      description: string;
      icon: string;
    }>;
  };
}

/**
 * ============================================
 * TIPOS DE DATOS DE LA APLICACIÓN (UI)
 * ============================================
 */

/**
 * Coordenadas geográficas
 */
export interface Coordinates {
  lat: number;
  lon: number;
}

/**
 * Datos de clima actual para la UI
 */
export interface CurrentWeather {
  location: string;
  country: string;
  temperature: number;
  condition: string;
  conditionCode: number;
  emoji: string;
  feelsLike: number;
  high: number;
  low: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  pressure: number;
  visibility: number;
  cloudiness: number;
  sunrise: number;
  sunset: number;
  date: string;
  timestamp: number;
  timezone: number;
}

/**
 * Datos de pronóstico por hora
 */
export interface HourlyForecast {
  time: string;
  temp: number;
  icon: string;
  emoji: string;
  condition: string;
  precipitation: number;
  timestamp: number;
  current?: boolean;
}

/**
 * Datos de pronóstico diario
 */
export interface DailyForecast {
  day: string;
  date: string;
  temp: {
    high: number;
    low: number;
  };
  icon: string;
  emoji: string;
  condition: string;
  precipitation: number;
  humidity: number;
  windSpeed: number;
  timestamp: number;
  highlighted?: boolean;
}

/**
 * Datos de calidad del aire
 */
export interface AirQuality {
  value: number;
  status: string;
  pollutant: string;
  components: {
    co: number;
    no2: number;
    o3: number;
    pm2_5: number;
    pm10: number;
  };
  timestamp: number;
}

/**
 * Respuesta completa de pronóstico para la UI
 */
export interface ForecastData {
  hourly: HourlyForecast[];
  daily: DailyForecast[];
  location: string;
  country: string;
  timezone: number;
}

/**
 * Datos de UV Index
 */
export interface UVIndexData {
  value: number;
  level: string;
  maxValue: number;
  recommendation: string;
  timestamp: number;
  isApproximation?: boolean;
}

/**
 * Alerta meteorológica derivada
 */
export interface WeatherAlert {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  description: string;
  icon: string;
  expiresIn?: string;
  metrics: Array<{
    label: string;
    value: string;
    icon: string;
  }>;
  timestamp: number;
}

/**
 * Tip de salud y estilo de vida
 */
export interface LifestyleTip {
  id: string;
  category: "sun" | "air" | "hydration" | "temperature" | "wind" | "visibility";
  icon: string;
  title: string;
  description: string;
  priority: number;
  color: string;
}

/**
 * ============================================
 * TIPOS DE ERROR Y ESTADO
 * ============================================
 */

/**
 * Error de la API
 */
export interface WeatherAPIError {
  code: string | number;
  message: string;
  timestamp: number;
}

/**
 * Estado de carga
 */
export type LoadingState = "idle" | "loading" | "success" | "error";

/**
 * Hook result type genérico
 */
export interface UseWeatherResult<T> {
  data: T | null;
  isLoading: boolean;
  error: WeatherAPIError | null;
  refetch: () => Promise<void>;
}
