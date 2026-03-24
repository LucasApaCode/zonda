import type {
  OpenWeatherCurrentResponse,
  OpenWeatherForecastResponse,
  OpenWeatherAirPollutionResponse,
  CurrentWeather,
  HourlyForecast,
  DailyForecast,
  AirQuality,
  ForecastData,
} from "../types/weather.types";
import {
  getWeatherEmoji,
  getAQICategory,
} from "../constants/weather.constants";

/**
 * Formatear fecha en español
 */
function formatDate(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const days = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];
  const months = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];

  const dayName = days[date.getDay()];
  const day = date.getDate();
  const month = months[date.getMonth()];

  return `${dayName}, ${day} de ${month}`;
}

/**
 * Formatear hora (HH:00)
 */
function formatHour(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const hours = date.getHours();
  return `${hours.toString().padStart(2, "0")}:00`;
}

/**
 * Formatear día de la semana corto
 */
function formatDayShort(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const days = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
  return days[date.getDay()];
}

/**
 * Formatear fecha corta (Mes DD)
 */
function formatDateShort(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const months = [
    "Ene",
    "Feb",
    "Mar",
    "Abr",
    "May",
    "Jun",
    "Jul",
    "Ago",
    "Sep",
    "Oct",
    "Nov",
    "Dic",
  ];
  return `${months[date.getMonth()]} ${date.getDate()}`;
}

/**
 * Verificar si un timestamp es "ahora" (dentro de 30 minutos)
 */
function isNow(timestamp: number): boolean {
  const diff = Math.abs(Date.now() - timestamp * 1000);
  return diff < 30 * 60 * 1000; // 30 minutos
}

/**
 * Verificar si un timestamp es hoy
 */
function isToday(timestamp: number): boolean {
  const date = new Date(timestamp * 1000);
  const today = new Date();
  return date.toDateString() === today.toDateString();
}

/**
 * Mapear respuesta de Current Weather a formato UI
 */
export function mapCurrentWeather(
  data: OpenWeatherCurrentResponse,
): CurrentWeather {
  const weather = data.weather[0];

  return {
    location: data.name,
    country: data.sys.country,
    temperature: Math.round(data.main.temp),
    condition: weather.description,
    conditionCode: weather.id,
    emoji: getWeatherEmoji(weather.id),
    feelsLike: Math.round(data.main.feels_like),
    high: Math.round(data.main.temp_max),
    low: Math.round(data.main.temp_min),
    humidity: data.main.humidity,
    windSpeed: Math.round(data.wind.speed * 3.6), // m/s a km/h
    windDirection: data.wind.deg,
    pressure: data.main.pressure,
    visibility: Math.round(data.visibility / 1000), // metros a km
    cloudiness: data.clouds.all,
    sunrise: data.sys.sunrise,
    sunset: data.sys.sunset,
    date: formatDate(data.dt),
    timestamp: data.dt,
  };
}

/**
 * Mapear respuesta de Forecast a pronóstico por hora (próximas 9 horas)
 */
export function mapHourlyForecast(
  data: OpenWeatherForecastResponse,
  limit: number = 9,
): HourlyForecast[] {
  const now = Date.now() / 1000;

  return data.list
    .filter((item) => item.dt >= now)
    .slice(0, limit)
    .map((item, index) => {
      const weather = item.weather[0];
      const isCurrent = index === 0 && isNow(item.dt);

      return {
        time: isCurrent ? "Ahora" : formatHour(item.dt),
        temp: Math.round(item.main.temp),
        icon: weather.icon,
        emoji: getWeatherEmoji(weather.id),
        condition: weather.description,
        precipitation: Math.round(item.pop * 100),
        timestamp: item.dt,
        current: isCurrent,
      };
    });
}

/**
 * Mapear respuesta de Forecast a pronóstico diario (5 días)
 * Agrupa por día y calcula máximas/mínimas
 */
export function mapDailyForecast(
  data: OpenWeatherForecastResponse,
): DailyForecast[] {
  const dayGroups = new Map<string, typeof data.list>();

  data.list.forEach((item) => {
    const date = new Date(item.dt * 1000);
    const dayKey = date.toDateString();

    if (!dayGroups.has(dayKey)) {
      dayGroups.set(dayKey, []);
    }
    dayGroups.get(dayKey)!.push(item);
  });

  const dailyData: DailyForecast[] = [];

  for (const [dayKey, items] of dayGroups) {
    if (dailyData.length >= 5) break;

    const temps = items.map((item) => item.main.temp);
    const high = Math.round(Math.max(...temps));
    const low = Math.round(Math.min(...temps));

    const noonItem = items.reduce((prev, curr) => {
      const prevHour = new Date(prev.dt * 1000).getHours();
      const currHour = new Date(curr.dt * 1000).getHours();
      return Math.abs(currHour - 12) < Math.abs(prevHour - 12) ? curr : prev;
    });

    const weather = noonItem.weather[0];
    const avgPrecipitation = Math.round(
      (items.reduce((sum, item) => sum + item.pop, 0) / items.length) * 100,
    );
    const avgHumidity = Math.round(
      items.reduce((sum, item) => sum + item.main.humidity, 0) / items.length,
    );
    const avgWindSpeed = Math.round(
      (items.reduce((sum, item) => sum + item.wind.speed, 0) / items.length) *
        3.6,
    );

    const timestamp = items[0].dt;
    const highlighted = isToday(timestamp);

    dailyData.push({
      day: highlighted ? "HOY" : formatDayShort(timestamp),
      date: formatDateShort(timestamp),
      temp: { high, low },
      icon: weather.icon,
      emoji: getWeatherEmoji(weather.id),
      condition: weather.description,
      precipitation: avgPrecipitation,
      humidity: avgHumidity,
      windSpeed: avgWindSpeed,
      timestamp,
      highlighted,
    });
  }

  return dailyData;
}

/**
 * Mapear respuesta completa de Forecast a formato UI combinado
 */
export function mapForecastData(
  data: OpenWeatherForecastResponse,
): ForecastData {
  return {
    hourly: mapHourlyForecast(data, 9),
    daily: mapDailyForecast(data),
    location: data.city.name,
    country: data.city.country,
  };
}

/**
 * Convertir AQI de OpenWeatherMap (1-5) a escala US estándar (0-500)
 * OpenWeatherMap: 1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor
 * Aproximación a escala US para consistencia con diseño
 */
function convertAQIToUSScale(aqiEuropean: number): number {
  const mapping: Record<number, number> = {
    1: 25, // Good -> 0-50
    2: 75, // Fair -> 51-100
    3: 125, // Moderate -> 101-150
    4: 175, // Poor -> 151-200
    5: 275, // Very Poor -> 201-300
  };
  return mapping[aqiEuropean] || 50;
}

/**
 * Determinar contaminante principal basado en componentes
 */
function getPrimaryPollutant(
  components: OpenWeatherAirPollutionResponse["list"][0]["components"],
): string {
  const pollutants = [
    { name: "PM2.5", value: components.pm2_5, threshold: 35 },
    { name: "PM10", value: components.pm10, threshold: 150 },
    { name: "Ozono", value: components.o3, threshold: 100 },
    { name: "NO₂", value: components.no2, threshold: 100 },
    { name: "SO₂", value: components.so2, threshold: 75 },
  ];

  const primary = pollutants.reduce((max, current) => {
    const currentRatio = current.value / current.threshold;
    const maxRatio = max.value / max.threshold;
    return currentRatio > maxRatio ? current : max;
  });

  return primary.name;
}

/**
 * Mapear respuesta de Air Pollution a formato UI
 */
export function mapAirQuality(
  data: OpenWeatherAirPollutionResponse,
): AirQuality {
  const pollution = data.list[0];
  const aqiUS = convertAQIToUSScale(pollution.main.aqi);
  const category = getAQICategory(aqiUS);

  return {
    value: aqiUS,
    status: category.label,
    pollutant: getPrimaryPollutant(pollution.components),
    components: {
      co: Math.round(pollution.components.co),
      no2: Math.round(pollution.components.no2),
      o3: Math.round(pollution.components.o3),
      pm2_5: Math.round(pollution.components.pm2_5),
      pm10: Math.round(pollution.components.pm10),
    },
    timestamp: pollution.dt,
  };
}
