import { useState, useEffect, useCallback } from "react";
import type { UVIndexData, WeatherAPIError } from "@/lib/types/weather.types";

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

  const hasValidCoordinates =
    lat !== undefined &&
    lon !== undefined &&
    Number.isFinite(lat) &&
    Number.isFinite(lon);

  const [data, setData] = useState<UVIndexData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<WeatherAPIError | null>(null);

  const fetchUVIndex = useCallback(async () => {
    if (
      lat === undefined ||
      lon === undefined ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon)
    ) {
      console.warn("[useUVIndex] No coordinates provided");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const url = `/api/uv-index?lat=${lat}&lon=${lon}`;
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Error al obtener UV Index");
      }

      const uvData: UVIndexData = await response.json();
      setData(uvData);
    } catch (err) {
      const errorObj: WeatherAPIError = {
        code: "FETCH_ERROR",
        message: err instanceof Error ? err.message : "Error desconocido",
        timestamp: Date.now(),
      };
      setError(errorObj);
      console.error("[useUVIndex] Error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [lat, lon]);

  useEffect(() => {
    if (autoFetch && hasValidCoordinates) {
      fetchUVIndex();
    }
  }, [autoFetch, hasValidCoordinates, fetchUVIndex]);

  useEffect(() => {
    if (!refreshInterval || !hasValidCoordinates) return;

    const intervalId = setInterval(() => {
      fetchUVIndex();
    }, refreshInterval);

    return () => clearInterval(intervalId);
  }, [refreshInterval, hasValidCoordinates, fetchUVIndex]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchUVIndex,
  };
}
