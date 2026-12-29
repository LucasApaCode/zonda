import type {
  CurrentWeather,
  WeatherAPIError,
} from "@/lib/types/weather.types";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import { useApiData } from "@/hooks/useApiData";

interface UseWeatherOptions {
  lat?: number;
  lon?: number;
  autoFetch?: boolean;
  refreshInterval?: number; // ms
}

interface UseWeatherResult {
  data: CurrentWeather | null;
  isLoading: boolean;
  error: WeatherAPIError | null;
  refetch: () => Promise<void>;
}

/**
 * Hook para obtener clima actual
 *
 * @example
 * const { data, isLoading, error, refetch } = useWeather();
 * const { data } = useWeather({ lat: -34.6037, lon: -58.3816 });
 */
export function useWeather(options: UseWeatherOptions = {}): UseWeatherResult {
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

  return useApiData<CurrentWeather>({
    url: `/api/weather?${params}`,
    autoFetch,
    refreshInterval,
    errorMessage: "Failed to fetch weather data",
    logLabel: "useWeather",
  });
}
