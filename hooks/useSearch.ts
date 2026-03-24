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

  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchResults = useCallback(
    async (searchQuery: string) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      if (searchQuery.length < minChars) {
        setResults([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      abortControllerRef.current = new AbortController();

      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(searchQuery)}`,
          { signal: abortControllerRef.current.signal },
        );

        if (!response.ok) {
          throw new Error("Error en la búsqueda");
        }

        const data: CitySearchResult[] = await response.json();
        setResults(data);
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        setError("No se pudieron cargar los resultados");
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    },
    [minChars],
  );

  const setQuery = useCallback(
    (newQuery: string) => {
      setQueryState(newQuery);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        fetchResults(newQuery);
      }, debounceMs);
    },
    [debounceMs, fetchResults],
  );

  const clearResults = useCallback(() => {
    setResults([]);
    setQueryState("");
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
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
