import { OPENWEATHER_CONFIG, DEFAULT_LOCATION } from "./weather.constants";

/**
 * Configuración del mapa interactivo
 */
export const MAP_CONFIG = {
  DEFAULT_CENTER: {
    lat: DEFAULT_LOCATION.lat,
    lon: DEFAULT_LOCATION.lon,
  },

  ZOOM: {
    DEFAULT: 11,
    MIN: 5,
    MAX: 18,
  },

  BASE_TILES: {
    URL: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    ATTRIBUTION:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },

  WEATHER_TILES: {
    BASE_URL: "https://tile.openweathermap.org/map",
    LAYERS: {
      PRECIPITATION: "precipitation_new",
      CLOUDS: "clouds_new",
      TEMPERATURE: "temp_new",
      WIND: "wind_new",
      PRESSURE: "pressure_new",
    },
    getLayerUrl: (layer: string) => {
      return `https://tile.openweathermap.org/map/${layer}/{z}/{x}/{y}.png?appid=${OPENWEATHER_CONFIG.API_KEY}`;
    },
  },

  OVERLAY_OPACITY: 0.6,

  MARKER: {
    POPUP_TEXT: "Tu ubicación",
  },
} as const;

/**
 * Tipo para las capas disponibles
 */
export type WeatherLayer = keyof typeof MAP_CONFIG.WEATHER_TILES.LAYERS;

/**
 * Obtener URL del tile layer para una capa específica
 */
export function getWeatherTileUrl(
  layer: WeatherLayer = "PRECIPITATION",
): string {
  const layerName = MAP_CONFIG.WEATHER_TILES.LAYERS[layer];
  return MAP_CONFIG.WEATHER_TILES.getLayerUrl(layerName);
}
