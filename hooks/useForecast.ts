import { useState, useEffect, useCallback } from "react";
import type { ForecastData, WeatherAPIError } from "@/lib/types/weather.types";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";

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

  const [data, setData] = useState<ForecastData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(autoFetch);
  const [error, setError] = useState<WeatherAPIError | null>(null);

  const fetchForecast = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
      });

      const response = await fetch(`/api/forecast?${params}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw {
          code: errorData.code || response.status,
          message: errorData.error || "Failed to fetch forecast data",
          timestamp: Date.now(),
        } as WeatherAPIError;
      }

      const forecastData: ForecastData = await response.json();
      setData(forecastData);
    } catch (err) {
      const weatherError = err as WeatherAPIError;
      setError(weatherError);
      console.error("[useForecast] Error:", weatherError);
    } finally {
      setIsLoading(false);
    }
  }, [lat, lon]);

  useEffect(() => {
    if (autoFetch) {
      fetchForecast();
    }
  }, [autoFetch, fetchForecast]);

  useEffect(() => {
    if (!refreshInterval) return;

    const intervalId = setInterval(() => {
      fetchForecast();
    }, refreshInterval);

    return () => clearInterval(intervalId);
  }, [refreshInterval, fetchForecast]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchForecast,
  };
}
