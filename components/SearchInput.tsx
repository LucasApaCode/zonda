"use client";

import { useState, useRef, useEffect } from "react";
import { Search, MapPin, Loader2, X } from "lucide-react";
import { useSearch } from "@/hooks/useSearch";
import type { CitySearchResult } from "@/lib/types/weather.types";

const MIN_CHARS = 2;

interface SearchInputProps {
  onSelectCity: (city: CitySearchResult) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Componente de búsqueda de ciudades con autocompletado
 */
export default function SearchInput({
  onSelectCity,
  placeholder = "Buscar ciudades...",
  className = "",
}: SearchInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { query, setQuery, results, isLoading, error, clearResults } =
    useSearch({
      debounceMs: 300,
      minChars: MIN_CHARS,
    });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // El dropdown se abre en cuanto la consulta alcanza el mínimo de caracteres
  const showDropdown = isOpen && query.length >= MIN_CHARS;

  const handleChange = (value: string) => {
    setQuery(value);
    setSelectedIndex(-1);
    setIsOpen(value.length >= MIN_CHARS);
  };

  const handleSelectCity = (city: CitySearchResult) => {
    onSelectCity(city);
    clearResults();
    setIsOpen(false);
    setSelectedIndex(-1);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showDropdown) return;

    if (e.key === "Escape") {
      setIsOpen(false);
      setSelectedIndex(-1);
      return;
    }

    if (results.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < results.length - 1 ? prev + 1 : prev,
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case "Enter":
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < results.length) {
          handleSelectCity(results[selectedIndex]);
        }
        break;
    }
  };

  const handleClear = () => {
    clearResults();
    setIsOpen(false);
    setSelectedIndex(-1);
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.focus();
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative group">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          {isLoading ? (
            <Loader2 size={16} className="text-primary animate-spin" />
          ) : (
            <Search
              size={16}
              className="text-outline group-focus-within:text-primary transition-colors"
            />
          )}
        </div>
        <input
          ref={inputRef}
          type="text"
          className="bg-surface-high border-none rounded-full py-2 pl-10 pr-10 text-sm w-32 sm:w-48 md:w-64 focus:ring-2 focus:ring-primary/20 focus:bg-surface-lowest transition-all outline-none"
          placeholder={placeholder}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() =>
            query.length >= MIN_CHARS && setIsOpen(true)
          }
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />
        {query.length > 0 && (
          <button
            onClick={handleClear}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-outline hover:text-on-surface transition-colors"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-surface-lowest rounded-xl shadow-ambient overflow-hidden z-50 border border-outline-variant/10">
          {results.length > 0 ? (
            <ul className="py-2 max-h-64 overflow-y-auto">
              {results.map((city, index) => (
                <li key={`${index}-${city.lat}-${city.lon}`}>
                  <button
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                      index === selectedIndex
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-surface-low text-on-surface"
                    }`}
                    onClick={() => handleSelectCity(city)}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <MapPin
                      size={16}
                      className={
                        index === selectedIndex
                          ? "text-primary"
                          : "text-on-surface-variant"
                      }
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {city.name}
                      </p>
                      <p className="text-xs text-on-surface-variant truncate">
                        {city.state
                          ? `${city.state}, ${city.country}`
                          : city.country}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : error ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-error font-medium">{error}</p>
              <p className="text-xs mt-1 text-on-surface-variant">
                Intenta nuevamente
              </p>
            </div>
          ) : isLoading ? (
            <div className="px-4 py-6 text-center text-on-surface-variant">
              <p className="text-sm">Buscando ciudades...</p>
            </div>
          ) : (
            <div className="px-4 py-6 text-center text-on-surface-variant">
              <p className="text-sm">No se encontraron ciudades</p>
              <p className="text-xs mt-1">Intenta con otro término</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
