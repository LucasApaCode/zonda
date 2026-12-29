import type { ForecastData, WeatherAPIError } from "@/lib/types/weather.types";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import { useApiData } from "@/hooks/useApiData";

interface UseForecastOptions {
  lat?: number;
  lon?: number;
  autoFetch?: boolean;
  refreshInterval?: number; // ms
}

interface UseForecastResult {
  data: ForecastData | null;
  isLoading: boolean;
  error: WeatherAPIError | null;
  refetch: () => Promise<void>;
}

/**
 * Hook para obtener pronóstico extendido (hourly + daily)
 *
 * @example
 * const { data, isLoading, error } = useForecast();
 * const hourly = data?.hourly; // Próximas 9 horas
 * const daily = data?.daily;   // Próximos 5 días
 */
export function useForecast(
  options: UseForecastOptions = {},
): UseForecastResult {
  const {
    lat = DEFAULT_LOCATION.lat,
    lon = DEFAULT_LOCATION.lon,
    autoFetch = true,
    refreshInterval,
  } = options;

  const params = new URLSearchParams({
    lat: lat.toString(),
    lon: lon.toString(),
  });

  return useApiData<ForecastData>({
    url: `/api/forecast?${params}`,
    autoFetch,
    refreshInterval,
    errorMessage: "Failed to fetch forecast data",
    logLabel: "useForecast",
  });
}
