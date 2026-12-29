import type {
  AirQuality,
  CitySearchResult,
  CurrentWeather,
  DailyForecast,
  ForecastData,
  HourlyForecast,
  UVIndexData,
} from "../types/weather.types";
import type {
  OpenMeteoAirQualityResponse,
  OpenMeteoDailyData,
  OpenMeteoForecastResponse,
  OpenMeteoGeocodingResponse,
  OpenMeteoHourlyData,
} from "../services/openMeteoService";
import { getAQICategory, getWeatherEmoji } from "../constants/weather.constants";

const DEFAULT_VISIBILITY_KM = 10;

export interface OpenMeteoLocationMeta {
  name?: string;
  country?: string;
}

export interface WmoCondition {
  condition: string;
  conditionCode: number;
  emoji: string;
  icon: string;
}

const WMO_CONDITIONS: Record<number, { condition: string; conditionCode: number }> = {
  0: { condition: "cielo despejado", conditionCode: 800 },
  1: { condition: "mayormente despejado", conditionCode: 801 },
  2: { condition: "parcialmente nublado", conditionCode: 802 },
  3: { condition: "nublado", conditionCode: 804 },
  45: { condition: "niebla", conditionCode: 741 },
  48: { condition: "niebla con escarcha", conditionCode: 741 },
  51: { condition: "llovizna ligera", conditionCode: 300 },
  53: { condition: "llovizna moderada", conditionCode: 301 },
  55: { condition: "llovizna densa", conditionCode: 302 },
  56: { condition: "llovizna helada ligera", conditionCode: 311 },
  57: { condition: "llovizna helada densa", conditionCode: 314 },
  61: { condition: "lluvia ligera", conditionCode: 500 },
  63: { condition: "lluvia moderada", conditionCode: 501 },
  65: { condition: "lluvia fuerte", conditionCode: 502 },
  66: { condition: "lluvia helada ligera", conditionCode: 511 },
  67: { condition: "lluvia helada fuerte", conditionCode: 511 },
  71: { condition: "nieve ligera", conditionCode: 600 },
  73: { condition: "nieve moderada", conditionCode: 601 },
  75: { condition: "nieve fuerte", conditionCode: 602 },
  77: { condition: "granos de nieve", conditionCode: 621 },
  80: { condition: "chubascos ligeros", conditionCode: 520 },
  81: { condition: "chubascos moderados", conditionCode: 521 },
  82: { condition: "chubascos fuertes", conditionCode: 522 },
  85: { condition: "chubascos de nieve ligeros", conditionCode: 620 },
  86: { condition: "chubascos de nieve fuertes", conditionCode: 622 },
  95: { condition: "tormenta eléctrica", conditionCode: 200 },
  96: { condition: "tormenta eléctrica con granizo ligero", conditionCode: 201 },
  99: { condition: "tormenta eléctrica con granizo fuerte", conditionCode: 202 },
};

const UNKNOWN_WMO_CODE = 999;

/**
 * Deriva un icono compatible con OpenWeatherMap a partir del código de condición.
 */
function iconFromConditionCode(code: number, isDay: boolean): string {
  const suffix = isDay ? "d" : "n";

  if (code >= 200 && code < 300) return `11${suffix}`;
  if (code >= 300 && code < 400) return `09${suffix}`;
  if (code >= 500 && code < 600) return `10${suffix}`;
  if (code >= 600 && code < 700) return `13${suffix}`;
  if (code >= 700 && code < 800) return `50${suffix}`;
  if (code === 800) return `01${suffix}`;
  if (code === 801) return `02${suffix}`;
  if (code === 802) return `03${suffix}`;
  if (code === 803 || code === 804) return `04${suffix}`;
  return `01${suffix}`;
}

/**
 * Mapear código WMO de Open-Meteo a descripción en español, emoji y
 * código numérico compatible con getWeatherEmoji y con el resto de la UI.
 */
export function mapWmoCode(
  code: number | null | undefined,
  isDay: boolean = true,
): WmoCondition {
  const known =
    typeof code === "number" && Number.isFinite(code)
      ? WMO_CONDITIONS[code]
      : undefined;

  if (!known) {
    const conditionCode = UNKNOWN_WMO_CODE;
    return {
      condition: "condición desconocida",
      conditionCode,
      emoji: getWeatherEmoji(conditionCode),
      icon: iconFromConditionCode(conditionCode, isDay),
    };
  }

  return {
    condition: known.condition,
    conditionCode: known.conditionCode,
    emoji: getWeatherEmoji(known.conditionCode),
    icon: iconFromConditionCode(known.conditionCode, isDay),
  };
}

/**
 * Construir la fecha local de la ciudad desplazando el timestamp por el
 * offset UTC (en segundos) y leyendo con getters UTC.
 */
function cityDate(timestamp: number, timezoneOffset: number): Date {
  return new Date((timestamp + timezoneOffset) * 1000);
}

/**
 * Clave de día calendario de la ciudad (YYYY-MM-DD)
 */
function cityDayKey(timestamp: number, timezoneOffset: number): string {
  const date = cityDate(timestamp, timezoneOffset);
  const month = (date.getUTCMonth() + 1).toString().padStart(2, "0");
  const day = date.getUTCDate().toString().padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

/**
 * Formatear fecha en español (zona horaria de la ciudad)
 */
function formatDate(timestamp: number, timezoneOffset: number): string {
  const date = cityDate(timestamp, timezoneOffset);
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

  const dayName = days[date.getUTCDay()];
  const day = date.getUTCDate();
  const month = months[date.getUTCMonth()];

  return `${dayName}, ${day} de ${month}`;
}

/**
 * Formatear hora (HH:00)
 */
function formatHour(timestamp: number, timezoneOffset: number): string {
  const date = cityDate(timestamp, timezoneOffset);
  const hours = date.getUTCHours();
  return `${hours.toString().padStart(2, "0")}:00`;
}

/**
 * Formatear día de la semana corto
 */
function formatDayShort(timestamp: number, timezoneOffset: number): string {
  const date = cityDate(timestamp, timezoneOffset);
  const days = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
  return days[date.getUTCDay()];
}

/**
 * Formatear fecha corta (Mes DD)
 */
function formatDateShort(timestamp: number, timezoneOffset: number): string {
  const date = cityDate(timestamp, timezoneOffset);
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
  return `${months[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/**
 * Verificar si un timestamp es hoy en la zona horaria de la ciudad
 */
function isToday(timestamp: number, timezoneOffset: number): boolean {
  const now = Math.floor(Date.now() / 1000);
  return (
    cityDayKey(timestamp, timezoneOffset) ===
    cityDayKey(now, timezoneOffset)
  );
}

function isDaytime(timestamp: number, timezoneOffset: number): boolean {
  const hour = cityDate(timestamp, timezoneOffset).getUTCHours();
  return hour >= 6 && hour < 20;
}

function getOffset(data: OpenMeteoForecastResponse): number {
  return typeof data.utc_offset_seconds === "number" &&
    Number.isFinite(data.utc_offset_seconds)
    ? data.utc_offset_seconds
    : 0;
}

function finiteNumber(
  value: number | null | undefined,
  fallback: number = 0,
): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function optionalNumber(
  value: number | null | undefined,
): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function valueAt(
  values: Array<number | null> | undefined,
  index: number,
): number | undefined {
  if (!Array.isArray(values)) return undefined;
  return optionalNumber(values[index]);
}

function timesAt(data: OpenMeteoHourlyData | undefined): number[] {
  if (!data || !Array.isArray(data.time)) return [];
  return data.time.filter(
    (time): time is number => typeof time === "number" && Number.isFinite(time),
  );
}

function deriveLocationName(data: OpenMeteoForecastResponse): string {
  if (typeof data.timezone === "string" && data.timezone.length > 0) {
    const segment = data.timezone.split("/").pop();
    if (segment) {
      return segment.replace(/_/g, " ");
    }
  }
  return "Ubicación";
}

function resolveLocation(
  data: OpenMeteoForecastResponse,
  meta?: OpenMeteoLocationMeta,
): { location: string; country: string } {
  return {
    location: meta?.name?.trim() || deriveLocationName(data),
    country: meta?.country?.trim() || "",
  };
}

function findDailyIndexForDay(
  data: OpenMeteoForecastResponse,
  timestamp: number,
  timezoneOffset: number,
): number {
  const dailyTimes = data.daily?.time;
  if (!Array.isArray(dailyTimes) || dailyTimes.length === 0) return -1;

  const dayKey = cityDayKey(timestamp, timezoneOffset);
  const matching = dailyTimes.findIndex(
    (time) =>
      typeof time === "number" &&
      Number.isFinite(time) &&
      cityDayKey(time, timezoneOffset) === dayKey,
  );

  return matching >= 0 ? matching : 0;
}

interface HourlyDayGroup {
  indices: number[];
  times: number[];
}

function groupHourlyByCityDay(
  hourly: OpenMeteoHourlyData | undefined,
  timezoneOffset: number,
): Map<string, HourlyDayGroup> {
  const groups = new Map<string, HourlyDayGroup>();
  if (!hourly || !Array.isArray(hourly.time)) return groups;

  hourly.time.forEach((time, index) => {
    if (typeof time !== "number" || !Number.isFinite(time)) return;

    const key = cityDayKey(time, timezoneOffset);
    const group = groups.get(key);
    if (group) {
      group.indices.push(index);
      group.times.push(time);
    } else {
      groups.set(key, { indices: [index], times: [time] });
    }
  });

  return groups;
}

function collectHourlyValues(
  values: Array<number | null> | undefined,
  indices: number[],
): number[] {
  if (!Array.isArray(values)) return [];
  return indices
    .map((index) => optionalNumber(values[index]))
    .filter((value): value is number => value !== undefined);
}

function average(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function maxOf(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return Math.max(...values);
}

function minOf(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return Math.min(...values);
}

/**
 * Mapear respuesta de Forecast a clima actual para la UI.
 * La visibilidad de Open-Meteo llega en metros y se entrega en km.
 */
export function applyLocationMeta<
  T extends { location: string; country: string },
>(data: T, name?: string, country?: string): T {
  const hasName = typeof name === "string" && name.trim() !== "";
  const hasCountry = typeof country === "string" && country.trim() !== "";
  if (!hasName && !hasCountry) return data;
  return {
    ...data,
    location: hasName ? name.trim() : data.location,
    country: hasCountry ? country.trim() : data.country,
  };
}

export function mapCurrentWeather(
  data: OpenMeteoForecastResponse,
  locationMeta?: OpenMeteoLocationMeta,
): CurrentWeather {
  const offset = getOffset(data);
  const current = data.current;
  const hourly = data.hourly;
  const firstHourlyTime = timesAt(hourly)[0];

  const timestamp = finiteNumber(current?.time, firstHourlyTime ?? 0);
  const weatherCode = finiteNumber(
    current?.weather_code,
    valueAt(hourly?.weather_code, 0) ?? 0,
  );
  const isDay =
    current?.is_day !== undefined ? current.is_day !== 0 : true;
  const condition = mapWmoCode(weatherCode, isDay);

  const temperature = finiteNumber(current?.temperature_2m);
  const dailyIndex = findDailyIndexForDay(data, timestamp, offset);
  const daily = data.daily;
  const dailyHigh =
    dailyIndex >= 0 ? valueAt(daily?.temperature_2m_max, dailyIndex) : undefined;
  const dailyLow =
    dailyIndex >= 0 ? valueAt(daily?.temperature_2m_min, dailyIndex) : undefined;
  const sunrise =
    dailyIndex >= 0 ? valueAt(daily?.sunrise, dailyIndex) : undefined;
  const sunset =
    dailyIndex >= 0 ? valueAt(daily?.sunset, dailyIndex) : undefined;

  const visibilityMeters = optionalNumber(current?.visibility);
  const visibility =
    visibilityMeters === undefined
      ? DEFAULT_VISIBILITY_KM
      : Math.round(visibilityMeters / 100) / 10;

  const { location, country } = resolveLocation(data, locationMeta);

  return {
    location,
    country,
    temperature: Math.round(temperature),
    condition: condition.condition,
    conditionCode: condition.conditionCode,
    emoji: condition.emoji,
    feelsLike: Math.round(
      finiteNumber(current?.apparent_temperature, temperature),
    ),
    high: Math.round(finiteNumber(dailyHigh, temperature)),
    low: Math.round(finiteNumber(dailyLow, temperature)),
    humidity: Math.round(
      finiteNumber(
        current?.relative_humidity_2m,
        valueAt(hourly?.relative_humidity_2m, 0) ?? 0,
      ),
    ),
    windSpeed: Math.round(finiteNumber(current?.wind_speed_10m)),
    windDirection: Math.round(finiteNumber(current?.wind_direction_10m)),
    pressure: Math.round(
      finiteNumber(current?.pressure_msl, finiteNumber(current?.surface_pressure)),
    ),
    visibility,
    cloudiness: Math.round(finiteNumber(current?.cloud_cover)),
    sunrise: finiteNumber(sunrise),
    sunset: finiteNumber(sunset),
    date: formatDate(timestamp, offset),
    timestamp,
    timezone: offset,
  };
}

function mapHourlyForecast(
  data: OpenMeteoForecastResponse,
  timezoneOffset: number,
  limit: number = 9,
): HourlyForecast[] {
  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time)) return [];

  const now = Math.floor(Date.now() / 1000);
  const result: HourlyForecast[] = [];

  for (let index = 0; index < hourly.time.length; index++) {
    if (result.length >= limit) break;

    const timestamp = hourly.time[index];
    if (
      typeof timestamp !== "number" ||
      !Number.isFinite(timestamp) ||
      timestamp < now
    ) {
      continue;
    }

    const isDay = isDaytime(timestamp, timezoneOffset);
    const condition = mapWmoCode(
      valueAt(hourly.weather_code, index),
      isDay,
    );
    const isCurrent = result.length === 0;

    result.push({
      time: isCurrent ? "Ahora" : formatHour(timestamp, timezoneOffset),
      temp: Math.round(finiteNumber(valueAt(hourly.temperature_2m, index))),
      icon: condition.icon,
      emoji: condition.emoji,
      condition: condition.condition,
      precipitation: Math.round(
        finiteNumber(valueAt(hourly.precipitation_probability, index)),
      ),
      timestamp,
      current: isCurrent,
    });
  }

  return result;
}

function buildDailyForecastFromHourly(
  data: OpenMeteoForecastResponse,
  timezoneOffset: number,
): DailyForecast[] {
  const hourly = data.hourly;
  const groups = groupHourlyByCityDay(hourly, timezoneOffset);
  const daily: DailyForecast[] = [];

  for (const group of groups.values()) {
    if (daily.length >= 5) break;

    const temperatures = collectHourlyValues(
      hourly?.temperature_2m,
      group.indices,
    );
    const precipitationValues = collectHourlyValues(
      hourly?.precipitation_probability,
      group.indices,
    );
    const humidityValues = collectHourlyValues(
      hourly?.relative_humidity_2m,
      group.indices,
    );
    const windValues = collectHourlyValues(
      hourly?.wind_speed_10m,
      group.indices,
    );

    const representativeIndex = group.indices.reduce((prev, curr) => {
      const prevHour = cityDate(
        group.times[group.indices.indexOf(prev)],
        timezoneOffset,
      ).getUTCHours();
      const currHour = cityDate(
        group.times[group.indices.indexOf(curr)],
        timezoneOffset,
      ).getUTCHours();
      return Math.abs(currHour - 12) < Math.abs(prevHour - 12) ? curr : prev;
    });

    const timestamp = group.times[0];
    const highlighted = isToday(timestamp, timezoneOffset);
    const condition = mapWmoCode(
      valueAt(hourly?.weather_code, representativeIndex),
      true,
    );
    const high = maxOf(temperatures);
    const low = minOf(temperatures);

    daily.push({
      day: highlighted ? "HOY" : formatDayShort(timestamp, timezoneOffset),
      date: formatDateShort(timestamp, timezoneOffset),
      temp: {
        high: Math.round(high ?? 0),
        low: Math.round(low ?? 0),
      },
      icon: condition.icon,
      emoji: condition.emoji,
      condition: condition.condition,
      precipitation: Math.round(maxOf(precipitationValues) ?? 0),
      humidity: Math.round(average(humidityValues) ?? 0),
      windSpeed: Math.round(average(windValues) ?? 0),
      timestamp,
      highlighted,
    });
  }

  return daily;
}

function mapDailyForecast(
  data: OpenMeteoForecastResponse,
  timezoneOffset: number,
): DailyForecast[] {
  const dailyData: OpenMeteoDailyData | undefined = data.daily;
  const dailyTimes = dailyData?.time;

  if (!dailyData || !Array.isArray(dailyTimes) || dailyTimes.length === 0) {
    return buildDailyForecastFromHourly(data, timezoneOffset);
  }

  const hourlyGroups = groupHourlyByCityDay(data.hourly, timezoneOffset);
  const daily: DailyForecast[] = [];

  for (let index = 0; index < dailyTimes.length; index++) {
    if (daily.length >= 5) break;

    const timestamp = dailyTimes[index];
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) {
      continue;
    }

    const group = hourlyGroups.get(cityDayKey(timestamp, timezoneOffset));
    const groupIndices = group?.indices ?? [];

    const hourlyTemps = collectHourlyValues(
      data.hourly?.temperature_2m,
      groupIndices,
    );
    const hourlyPrecipitation = collectHourlyValues(
      data.hourly?.precipitation_probability,
      groupIndices,
    );
    const hourlyHumidity = collectHourlyValues(
      data.hourly?.relative_humidity_2m,
      groupIndices,
    );
    const hourlyWind = collectHourlyValues(
      data.hourly?.wind_speed_10m,
      groupIndices,
    );

    const high = valueAt(dailyData.temperature_2m_max, index);
    const low = valueAt(dailyData.temperature_2m_min, index);
    const precipitation = valueAt(
      dailyData.precipitation_probability_max,
      index,
    );
    const windSpeed = valueAt(dailyData.wind_speed_10m_max, index);

    const condition = mapWmoCode(
      valueAt(dailyData.weather_code, index),
      true,
    );
    const highlighted = isToday(timestamp, timezoneOffset);

    daily.push({
      day: highlighted ? "HOY" : formatDayShort(timestamp, timezoneOffset),
      date: formatDateShort(timestamp, timezoneOffset),
      temp: {
        high: Math.round(high ?? maxOf(hourlyTemps) ?? 0),
        low: Math.round(low ?? minOf(hourlyTemps) ?? 0),
      },
      icon: condition.icon,
      emoji: condition.emoji,
      condition: condition.condition,
      precipitation: Math.round(
        precipitation ?? maxOf(hourlyPrecipitation) ?? 0,
      ),
      humidity: Math.round(average(hourlyHumidity) ?? 0),
      windSpeed: Math.round(windSpeed ?? average(hourlyWind) ?? 0),
      timestamp,
      highlighted,
    });
  }

  return daily;
}

/**
 * Mapear respuesta de Forecast a pronóstico combinado para la UI.
 */
export function mapForecastData(
  data: OpenMeteoForecastResponse,
  locationMeta?: OpenMeteoLocationMeta,
): ForecastData {
  const timezoneOffset = getOffset(data);
  const { location, country } = resolveLocation(data, locationMeta);

  return {
    hourly: mapHourlyForecast(data, timezoneOffset, 9),
    daily: mapDailyForecast(data, timezoneOffset),
    location,
    country,
    timezone: timezoneOffset,
  };
}

function getPrimaryPollutant(
  components: OpenMeteoAirQualityResponse["current"],
): string {
  const pollutants = [
    {
      name: "PM2.5",
      value: finiteNumber(components?.pm2_5),
      threshold: 35,
    },
    { name: "PM10", value: finiteNumber(components?.pm10), threshold: 150 },
    { name: "Ozono", value: finiteNumber(components?.ozone), threshold: 100 },
    {
      name: "NO₂",
      value: finiteNumber(components?.nitrogen_dioxide),
      threshold: 100,
    },
    {
      name: "SO₂",
      value: finiteNumber(components?.sulphur_dioxide),
      threshold: 75,
    },
  ];

  const primary = pollutants.reduce((max, current) => {
    const currentRatio = current.value / current.threshold;
    const maxRatio = max.value / max.threshold;
    return currentRatio > maxRatio ? current : max;
  });

  return primary.name;
}

/**
 * Mapear respuesta de Air Quality de Open-Meteo a formato UI.
 */
export function mapAirQuality(
  data: OpenMeteoAirQualityResponse,
): AirQuality {
  const current = data.current;
  const value = Math.max(0, Math.round(finiteNumber(current?.us_aqi)));
  const category = getAQICategory(value);

  return {
    value,
    status: category.label,
    pollutant: getPrimaryPollutant(current),
    components: {
      co: Math.round(finiteNumber(current?.carbon_monoxide)),
      no2: Math.round(finiteNumber(current?.nitrogen_dioxide)),
      o3: Math.round(finiteNumber(current?.ozone)),
      pm2_5: Math.round(finiteNumber(current?.pm2_5)),
      pm10: Math.round(finiteNumber(current?.pm10)),
    },
    timestamp: finiteNumber(current?.time),
  };
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function getUVLevel(uv: number): string {
  if (uv < 3) return "Bajo";
  if (uv < 6) return "Moderado";
  if (uv < 8) return "Alto";
  if (uv < 11) return "Muy Alto";
  return "Extremo";
}

function getUVRecommendation(uv: number): string {
  if (uv < 3) {
    return "Puedes permanecer en el exterior de forma segura.";
  }
  if (uv < 6) {
    return "Riesgo moderado de daño por exposición solar sin protección.";
  }
  if (uv < 8) {
    return "Usa protector solar SPF 30+. Busca sombra durante las horas del mediodía.";
  }
  if (uv < 11) {
    return "Protección extra requerida. Usa SPF 50+, ropa protectora y evita el sol del mediodía.";
  }
  return "Riesgo extremo. Evita la exposición solar entre 10 AM y 4 PM. Protección máxima necesaria.";
}

/**
 * Mapear respuesta de Forecast a UV Index de la hora actual.
 * currentTime se expresa en epoch segundos (por defecto, ahora).
 */
export function mapUVIndex(
  data: OpenMeteoForecastResponse,
  currentTime: number = Math.floor(Date.now() / 1000),
): UVIndexData {
  const offset = getOffset(data);
  const hourly = data.hourly;
  const hourlyTimes = timesAt(hourly);

  let slotIndex = -1;
  for (let index = 0; index < hourlyTimes.length; index++) {
    if (hourlyTimes[index] <= currentTime) {
      slotIndex = index;
    } else {
      break;
    }
  }
  if (slotIndex === -1 && hourlyTimes.length > 0) {
    slotIndex = 0;
  }

  const currentSlotTimestamp =
    slotIndex >= 0 ? hourlyTimes[slotIndex] : currentTime;
  const value = Math.max(
    0,
    roundOneDecimal(finiteNumber(valueAt(hourly?.uv_index, slotIndex))),
  );

  const dailyIndex = findDailyIndexForDay(data, currentTime, offset);
  let maxValue = roundOneDecimal(
    finiteNumber(
      dailyIndex >= 0
        ? valueAt(data.daily?.uv_index_max, dailyIndex)
        : undefined,
    ),
  );

  if (maxValue === 0 && hourly) {
    const dayKey = cityDayKey(currentTime, offset);
    const hourlyDayValues = collectHourlyValues(
      hourly.uv_index,
      hourlyTimes
        .map((time, index) => ({ time, index }))
        .filter(({ time }) => cityDayKey(time, offset) === dayKey)
        .map(({ index }) => index),
    );
    maxValue = roundOneDecimal(Math.max(0, maxOf(hourlyDayValues) ?? 0));
  }

  return {
    value,
    level: getUVLevel(value),
    maxValue,
    recommendation: getUVRecommendation(value),
    timestamp: currentSlotTimestamp * 1000,
    isApproximation: false,
  };
}

/**
 * Mapear resultados de Geocoding de Open-Meteo a CitySearchResult[].
 */
export function mapCityResults(
  data: OpenMeteoGeocodingResponse,
): CitySearchResult[] {
  const results = Array.isArray(data.results) ? data.results : [];

  return results
    .filter(
      (city) =>
        city !== null &&
        city !== undefined &&
        typeof city.name === "string" &&
        city.name.trim() !== "" &&
        typeof city.latitude === "number" &&
        Number.isFinite(city.latitude) &&
        typeof city.longitude === "number" &&
        Number.isFinite(city.longitude),
    )
    .map((city) => {
      const state =
        typeof city.admin1 === "string" && city.admin1.trim() !== ""
          ? city.admin1
          : undefined;
      const country = typeof city.country === "string" ? city.country : "";
      const displayName = [city.name, state, country]
        .filter((part): part is string => Boolean(part))
        .join(", ");

      return {
        name: city.name,
        country,
        ...(state !== undefined ? { state } : {}),
        lat: city.latitude,
        lon: city.longitude,
        displayName,
      };
    });
}
