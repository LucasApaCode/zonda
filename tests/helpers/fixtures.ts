import type {
  AirQuality,
  CurrentWeather,
  OpenWeatherCurrentResponse,
  OpenWeatherForecastResponse,
  UVIndexData,
} from "@/lib/types/weather.types";

export function makeCurrentWeather(
  overrides: Partial<CurrentWeather> = {},
): CurrentWeather {
  return {
    location: "Santiago",
    country: "CL",
    temperature: 20,
    condition: "cielo despejado",
    conditionCode: 800,
    emoji: "☀️",
    feelsLike: 20,
    high: 25,
    low: 15,
    humidity: 50,
    windSpeed: 10,
    windDirection: 180,
    pressure: 1013,
    visibility: 10,
    cloudiness: 0,
    sunrise: 0,
    sunset: 0,
    date: "Lunes, 1 de Enero",
    timestamp: 0,
    timezone: 0,
    ...overrides,
  };
}

export function makeAirQuality(
  overrides: Partial<AirQuality> = {},
): AirQuality {
  return {
    value: 25,
    status: "EXCELENTE",
    pollutant: "PM2.5",
    components: {
      co: 100,
      no2: 10,
      o3: 20,
      pm2_5: 5,
      pm10: 10,
    },
    timestamp: 0,
    ...overrides,
  };
}

export function makeUV(overrides: Partial<UVIndexData> = {}): UVIndexData {
  return {
    value: 3,
    level: "Moderado",
    maxValue: 11,
    recommendation: "Recomendación",
    timestamp: 0,
    isApproximation: true,
    ...overrides,
  };
}

export function makeCurrentResponse(
  overrides: Partial<OpenWeatherCurrentResponse> = {},
): OpenWeatherCurrentResponse {
  return {
    coord: { lon: -70.6693, lat: -33.4489 },
    weather: [
      {
        id: 800,
        main: "Clear",
        description: "cielo despejado",
        icon: "01d",
      },
    ],
    base: "stations",
    main: {
      temp: 20.4,
      feels_like: 20.2,
      temp_min: 15.6,
      temp_max: 25.5,
      pressure: 1013,
      humidity: 50,
    },
    visibility: 10000,
    wind: { speed: 10, deg: 180 },
    clouds: { all: 0 },
    dt: 1700000000,
    sys: {
      country: "CL",
      sunrise: 1699990000,
      sunset: 1700030000,
    },
    timezone: -10800,
    id: 3871336,
    name: "Santiago",
    cod: 200,
    ...overrides,
  };
}

export function makeForecastItem(options: {
  dt: number;
  temp: number;
  description?: string;
  weatherId?: number;
  icon?: string;
  humidity?: number;
  windSpeed?: number;
  pop?: number;
}): OpenWeatherForecastResponse["list"][number] {
  return {
    dt: options.dt,
    main: {
      temp: options.temp,
      feels_like: options.temp,
      temp_min: options.temp,
      temp_max: options.temp,
      pressure: 1013,
      sea_level: 1013,
      grnd_level: 1013,
      humidity: options.humidity ?? 50,
      temp_kf: 0,
    },
    weather: [
      {
        id: options.weatherId ?? 800,
        main: "Clear",
        description: options.description ?? "cielo despejado",
        icon: options.icon ?? "01d",
      },
    ],
    clouds: { all: 0 },
    wind: { speed: options.windSpeed ?? 5, deg: 180 },
    visibility: 10000,
    pop: options.pop ?? 0,
    sys: { pod: "d" },
    dt_txt: "2024-07-15 12:00:00",
  };
}

export function makeForecastResponse(options: {
  list: OpenWeatherForecastResponse["list"];
  timezone: number;
  name?: string;
  country?: string;
}): OpenWeatherForecastResponse {
  return {
    cod: "200",
    message: 0,
    cnt: options.list.length,
    list: options.list,
    city: {
      id: 3871336,
      name: options.name ?? "Santiago",
      coord: { lat: -33.4489, lon: -70.6693 },
      country: options.country ?? "CL",
      population: 5000000,
      timezone: options.timezone,
      sunrise: 1699990000,
      sunset: 1700030000,
    },
  };
}
