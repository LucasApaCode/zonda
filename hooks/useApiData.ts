import { useCallback, useEffect, useRef, useState } from "react";
import type { WeatherAPIError } from "@/lib/types/weather.types";

interface UseApiDataOptions {
  url: string | null;
  autoFetch?: boolean;
  refreshInterval?: number; // ms
  initialLoading?: boolean;
  errorMessage: string;
  logLabel: string;
  missingUrlWarning?: string;
}

interface UseApiDataResult<T> {
  data: T | null;
  isLoading: boolean;
  error: WeatherAPIError | null;
  refetch: () => Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isWeatherAPIError(value: unknown): value is WeatherAPIError {
  if (!isRecord(value)) return false;
  const { code, message, timestamp } = value;
  return (
    (typeof code === "string" || typeof code === "number") &&
    typeof message === "string" &&
    typeof timestamp === "number"
  );
}

function isAbortError(error: unknown): boolean {
  return isRecord(error) && error.name === "AbortError";
}

function createWeatherError(
  code: string | number,
  message: string,
): WeatherAPIError {
  return { code, message, timestamp: Date.now() };
}

function normalizeError(
  error: unknown,
  fallbackMessage: string,
): WeatherAPIError {
  if (isWeatherAPIError(error)) return error;

  if (isRecord(error)) {
    const rawCode = error.code;
    const code =
      typeof rawCode === "string" || typeof rawCode === "number"
        ? rawCode
        : "NETWORK_ERROR";
    const rawMessage = error.message;
    const message =
      typeof rawMessage === "string" && rawMessage.length > 0
        ? rawMessage
        : fallbackMessage;
    return createWeatherError(code, message);
  }

  if (typeof error === "string" && error.length > 0) {
    return createWeatherError("NETWORK_ERROR", error);
  }

  return createWeatherError("NETWORK_ERROR", fallbackMessage);
}

async function buildHttpError(
  response: Response,
  fallbackMessage: string,
): Promise<WeatherAPIError> {
  let payload: unknown = null;
  try {
    const text = await response.text();
    if (text.length > 0) {
      payload = JSON.parse(text);
    }
  } catch {
    payload = null;
  }

  const record = isRecord(payload) ? payload : null;
  const rawCode = record?.code ?? record?.status;
  const code =
    typeof rawCode === "string" || typeof rawCode === "number"
      ? rawCode
      : response.status;
  const rawMessage = record?.error ?? record?.message;
  const message =
    typeof rawMessage === "string" && rawMessage.length > 0
      ? rawMessage
      : fallbackMessage;

  return createWeatherError(code, message);
}

/**
 * Hook compartido para consumir endpoints de la app con ciclo de vida de
 * request seguro: aborta el request anterior, ignora respuestas obsoletas,
 * limpia en unmount y normaliza errores a `WeatherAPIError`.
 */
export function useApiData<T>({
  url,
  autoFetch = true,
  refreshInterval,
  initialLoading,
  errorMessage,
  logLabel,
  missingUrlWarning,
}: UseApiDataOptions): UseApiDataResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(
    () => initialLoading ?? (autoFetch && url !== null),
  );
  const [error, setError] = useState<WeatherAPIError | null>(null);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchData = useCallback(async () => {
    if (!url) {
      if (missingUrlWarning) {
        console.warn(missingUrlWarning);
      }
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (requestId !== requestIdRef.current) return;

      if (!response.ok) {
        throw await buildHttpError(response, errorMessage);
      }

      let payload: T;
      try {
        payload = (await response.json()) as T;
      } catch {
        throw createWeatherError(response.status, errorMessage);
      }

      if (requestId !== requestIdRef.current) return;
      setData(payload);
    } catch (err) {
      if (requestId !== requestIdRef.current || isAbortError(err)) return;
      const weatherError = normalizeError(err, errorMessage);
      setError(weatherError);
      console.error(`[${logLabel}] Error:`, weatherError);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, [url, errorMessage, logLabel, missingUrlWarning]);

  // Al pasar de una URL válida a `null` se aborta el request en vuelo y se
  // invalida su id para que una respuesta tardía no actualice estado.
  useEffect(() => {
    if (url !== null) return;
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
  }, [url]);

  useEffect(() => {
    if (!autoFetch || !url) return;
    void fetchData();
  }, [autoFetch, url, fetchData]);

  useEffect(() => {
    if (!refreshInterval || !url) return;

    const intervalId = setInterval(() => {
      void fetchData();
    }, refreshInterval);

    return () => clearInterval(intervalId);
  }, [refreshInterval, url, fetchData]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  return {
    data,
    isLoading,
    error,
    refetch: fetchData,
  };
}
