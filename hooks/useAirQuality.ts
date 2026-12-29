import type { AirQuality, WeatherAPIError } from "@/lib/types/weather.types";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import { useApiData } from "@/hooks/useApiData";

interface UseAirQualityOptions {
  lat?: number;
  lon?: number;
  autoFetch?: boolean;
  refreshInterval?: number; // ms
}

interface UseAirQualityResult {
  data: AirQuality | null;
  isLoading: boolean;
  error: WeatherAPIError | null;
  refetch: () => Promise<void>;
}

/**
 * Hook para obtener calidad del aire
 *
 * @example
 * const { data, isLoading, error } = useAirQuality();
 * console.log(data?.value, data?.status); // 24, "EXCELENTE"
 */
export function useAirQuality(
  options: UseAirQualityOptions = {},
): UseAirQualityResult {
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

  return useApiData<AirQuality>({
    url: `/api/air-quality?${params}`,
    autoFetch,
    refreshInterval,
    errorMessage: "Failed to fetch air quality data",
    logLabel: "useAirQuality",
  });
}
