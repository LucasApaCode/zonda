/**
 * OpenWeatherMap API Configuration
 */
export const OPENWEATHER_CONFIG = {
  BASE_URL: "https://api.openweathermap.org/data/2.5",
  API_KEY: process.env.NEXT_PUBLIC_OPENWEATHERMAP_API_KEY || "",
  ENDPOINTS: {
    CURRENT: "/weather",
    FORECAST: "/forecast",
    AIR_POLLUTION: "/air_pollution",
  },
  DEFAULT_PARAMS: {
    units: "metric",
    lang: "es",
  },
} as const;

/**
 * Santiago de Chile - Coordenadas por defecto
 */
export const DEFAULT_LOCATION = {
  lat: Number(process.env.NEXT_PUBLIC_DEFAULT_LAT) || -33.4489,
  lon: Number(process.env.NEXT_PUBLIC_DEFAULT_LON) || -70.6693,
  name: "Santiago",
  country: "Chile",
} as const;

/**
 * Configuración de caché
 */
export const CACHE_CONFIG = {
  TTL_MINUTES: Number(process.env.CACHE_TTL_MINUTES) || 5,
  TTL_MS: (Number(process.env.CACHE_TTL_MINUTES) || 5) * 60 * 1000,
} as const;

/**
 * Mapeo de códigos de condición de OpenWeatherMap a emojis
 * Basado en: https://openweathermap.org/weather-conditions
 */
export const WEATHER_CONDITION_EMOJI: Record<string, string> = {
  "200": "⛈️",
  "201": "⛈️",
  "202": "⛈️",
  "210": "⛈️",
  "211": "⛈️",
  "212": "⛈️",
  "221": "⛈️",
  "230": "⛈️",
  "231": "⛈️",
  "232": "⛈️",

  "300": "🌦️",
  "301": "🌦️",
  "302": "🌦️",
  "310": "🌦️",
  "311": "🌦️",
  "312": "🌦️",
  "313": "🌦️",
  "314": "🌦️",
  "321": "🌦️",

  "500": "🌧️",
  "501": "🌧️",
  "502": "🌧️",
  "503": "🌧️",
  "504": "🌧️",
  "511": "🌧️",
  "520": "🌧️",
  "521": "🌧️",
  "522": "🌧️",
  "531": "🌧️",

  "600": "❄️",
  "601": "❄️",
  "602": "❄️",
  "611": "🌨️",
  "612": "🌨️",
  "613": "🌨️",
  "615": "🌨️",
  "616": "🌨️",
  "620": "❄️",
  "621": "❄️",
  "622": "❄️",

  "701": "🌫️",
  "711": "🌫️",
  "721": "🌫️",
  "731": "🌫️",
  "741": "🌫️",
  "751": "🌫️",
  "761": "🌫️",
  "762": "🌫️",
  "771": "💨",
  "781": "🌪️",

  "800": "☀️",

  "801": "🌤️",
  "802": "⛅",
  "803": "☁️",
  "804": "☁️",
};

/**
 * Mapeo de índice AQI a categorías en español
 */
export const AQI_CATEGORIES = [
  {
    max: 50,
    label: "EXCELENTE",
    color: "text-green-600",
    bgColor: "bg-green-100",
  },
  { max: 100, label: "BUENA", color: "text-lime-600", bgColor: "bg-lime-100" },
  {
    max: 150,
    label: "MODERADA",
    color: "text-yellow-600",
    bgColor: "bg-yellow-100",
  },
  {
    max: 200,
    label: "MALA",
    color: "text-orange-600",
    bgColor: "bg-orange-100",
  },
  { max: 300, label: "MUY MALA", color: "text-red-600", bgColor: "bg-red-100" },
  {
    max: Infinity,
    label: "PELIGROSA",
    color: "text-purple-600",
    bgColor: "bg-purple-100",
  },
] as const;

/**
 * Obtener emoji de condición climática por código
 */
export function getWeatherEmoji(code: number | string): string {
  const codeStr = String(code);
  return WEATHER_CONDITION_EMOJI[codeStr] || "🌡️";
}

/**
 * Obtener categoría de AQI
 */
export function getAQICategory(aqi: number) {
  return (
    AQI_CATEGORIES.find((cat) => aqi <= cat.max) ||
    AQI_CATEGORIES[AQI_CATEGORIES.length - 1]
  );
}

/**
 * Obtener emoji basado en hora del día para sol/luna
 */
export function getTimeBasedEmoji(hour: number): string {
  if (hour >= 6 && hour < 12) return "🌅"; // Mañana
  if (hour >= 12 && hour < 18) return "☀️"; // Tarde
  if (hour >= 18 && hour < 20) return "🌆"; // Atardecer
  return "🌙"; // Noche
}
