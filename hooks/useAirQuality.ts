import { useState, useEffect, useCallback } from "react";
import type { AirQuality, WeatherAPIError } from "@/lib/types/weather.types";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";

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

  const [data, setData] = useState<AirQuality | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(autoFetch);
  const [error, setError] = useState<WeatherAPIError | null>(null);

  const fetchAirQuality = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
      });

      const response = await fetch(`/api/air-quality?${params}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw {
          code: errorData.code || response.status,
          message: errorData.error || "Failed to fetch air quality data",
          timestamp: Date.now(),
        } as WeatherAPIError;
      }

      const airQualityData: AirQuality = await response.json();
      setData(airQualityData);
    } catch (err) {
      const weatherError = err as WeatherAPIError;
      setError(weatherError);
      console.error("[useAirQuality] Error:", weatherError);
    } finally {
      setIsLoading(false);
    }
  }, [lat, lon]);

  useEffect(() => {
    if (autoFetch) {
      fetchAirQuality();
    }
  }, [autoFetch, fetchAirQuality]);

  useEffect(() => {
    if (!refreshInterval) return;

    const intervalId = setInterval(() => {
      fetchAirQuality();
    }, refreshInterval);

    return () => clearInterval(intervalId);
  }, [refreshInterval, fetchAirQuality]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchAirQuality,
  };
}
