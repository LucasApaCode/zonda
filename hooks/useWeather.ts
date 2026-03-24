import { useState, useEffect, useCallback } from "react";
import type {
  CurrentWeather,
  WeatherAPIError,
  Coordinates,
} from "@/lib/types/weather.types";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";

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

  const [data, setData] = useState<CurrentWeather | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(autoFetch);
  const [error, setError] = useState<WeatherAPIError | null>(null);

  const fetchWeather = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
      });

      const response = await fetch(`/api/weather?${params}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw {
          code: errorData.code || response.status,
          message: errorData.error || "Failed to fetch weather data",
          timestamp: Date.now(),
        } as WeatherAPIError;
      }

      const weatherData: CurrentWeather = await response.json();
      setData(weatherData);
    } catch (err) {
      const weatherError = err as WeatherAPIError;
      setError(weatherError);
      console.error("[useWeather] Error:", weatherError);
    } finally {
      setIsLoading(false);
    }
  }, [lat, lon]);

  useEffect(() => {
    if (autoFetch) {
      fetchWeather();
    }
  }, [autoFetch, fetchWeather]);

  useEffect(() => {
    if (!refreshInterval) return;

    const intervalId = setInterval(() => {
      fetchWeather();
    }, refreshInterval);

    return () => clearInterval(intervalId);
  }, [refreshInterval, fetchWeather]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchWeather,
  };
}
