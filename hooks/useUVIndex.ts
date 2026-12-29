import type { UVIndexData, WeatherAPIError } from "@/lib/types/weather.types";
import { useApiData } from "@/hooks/useApiData";

interface UseUVIndexOptions {
  lat?: number;
  lon?: number;
  autoFetch?: boolean;
  refreshInterval?: number;
}

interface UseUVIndexResult {
  data: UVIndexData | null;
  isLoading: boolean;
  error: WeatherAPIError | null;
  refetch: () => Promise<void>;
}

/**
 * Hook para obtener datos de UV Index
 *
 * @param options - Opciones de configuración
 * @param options.lat - Latitud (opcional si autoFetch es false)
 * @param options.lon - Longitud (opcional si autoFetch es false)
 * @param options.autoFetch - Si debe hacer fetch automáticamente al montar (default: true)
 * @param options.refreshInterval - Intervalo de refresco en ms (opcional)
 *
 * @example
 * ```tsx
 * const { data, isLoading, error, refetch } = useUVIndex({
 *   lat: -33.4489,
 *   lon: -70.6693,
 *   autoFetch: true,
 * });
 * ```
 */
export function useUVIndex(options: UseUVIndexOptions = {}): UseUVIndexResult {
  const { lat, lon, autoFetch = true, refreshInterval } = options;

  const url =
    lat !== undefined &&
    lon !== undefined &&
    Number.isFinite(lat) &&
    Number.isFinite(lon)
      ? `/api/uv-index?lat=${lat}&lon=${lon}`
      : null;

  return useApiData<UVIndexData>({
    url,
    autoFetch,
    refreshInterval,
    initialLoading: false,
    errorMessage: "Error al obtener UV Index",
    logLabel: "useUVIndex",
    missingUrlWarning: "[useUVIndex] No coordinates provided",
  });
}
