"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { CitySearchResult } from "@/lib/types/weather.types";

interface UseSearchOptions {
  debounceMs?: number;
  minChars?: number;
}

interface UseSearchResult {
  query: string;
  setQuery: (query: string) => void;
  results: CitySearchResult[];
  isLoading: boolean;
  error: string | null;
  clearResults: () => void;
}

/**
 * Hook para buscar ciudades con debounce
 */
export function useSearch(options: UseSearchOptions = {}): UseSearchResult {
  const { debounceMs = 300, minChars = 2 } = options;

  const [query, setQueryState] = useState("");
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const fetchResults = useCallback(
    async (searchQuery: string) => {
      // Cada nueva búsqueda invalida cualquier request anterior
      const requestId = ++requestIdRef.current;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      if (searchQuery.length < minChars) {
        setResults([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(searchQuery)}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Error en la búsqueda");
        }

        const data: CitySearchResult[] = await response.json();

        // Respuesta obsoleta: no pisa el estado de una búsqueda más reciente
        if (requestId !== requestIdRef.current) return;

        setResults(data);
      } catch (err) {
        // Error de un request obsoleto: no toca el estado actual
        if (requestId !== requestIdRef.current) return;
        if ((err as Error).name === "AbortError") {
          return;
        }
        setError("No se pudieron cargar los resultados");
        setResults([]);
      } finally {
        // Solo el request vigente puede apagar el loading
        if (requestId === requestIdRef.current) {
          abortControllerRef.current = null;
          setIsLoading(false);
        }
      }
    },
    [minChars],
  );

  const setQuery = useCallback(
    (newQuery: string) => {
      setQueryState(newQuery);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }

      // Invalida y aborta el request en vuelo de inmediato: una respuesta
      // vieja no puede tocar loading/results/error durante el debounce.
      requestIdRef.current += 1;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      // Mientras el debounce está pendiente hay una búsqueda en curso:
      // mantener el loading evita mostrar "sin resultados" antes de consultar.
      setIsLoading(newQuery.length >= minChars);

      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        fetchResults(newQuery);
      }, debounceMs);
    },
    [debounceMs, fetchResults, minChars],
  );

  const clearResults = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    // Invalida y aborta cualquier request en vuelo
    requestIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setResults([]);
    setQueryState("");
    setIsLoading(false);
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    query,
    setQuery,
    results,
    isLoading,
    error,
    clearResults,
  };
}
