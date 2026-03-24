"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
  useEffect,
} from "react";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import type { Coordinates, CitySearchResult } from "@/lib/types/weather.types";

interface LocationContextType {
  location: Coordinates;
  locationName: string;
  setLocation: (coords: Coordinates, name?: string) => void;
  selectCity: (city: CitySearchResult) => void;
}

const LocationContext = createContext<LocationContextType | undefined>(
  undefined,
);

interface LocationProviderProps {
  children: ReactNode;
}

const STORAGE_KEY = "atmospheric-location";

/**
 * Provider para el estado global de ubicación
 * Persiste en localStorage para mantener entre navegaciones
 */
export function LocationProvider({ children }: LocationProviderProps) {
  const [location, setLocationState] = useState<Coordinates>({
    lat: DEFAULT_LOCATION.lat,
    lon: DEFAULT_LOCATION.lon,
  });
  const [locationName, setLocationName] = useState<string>(
    DEFAULT_LOCATION.name,
  );
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const { location: storedLocation, name } = JSON.parse(stored);
        setLocationState(storedLocation);
        setLocationName(name);
        setIsHydrated(true);
        return;
      } catch (error) {
        console.error(
          "[LocationContext] Error loading from localStorage:",
          error,
        );
        localStorage.removeItem(STORAGE_KEY);
        setIsHydrated(true);
        return;
      }
    }

    if (!navigator.geolocation) {
      setIsHydrated(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude: lat, longitude: lon } = position.coords;

        setLocationState({ lat, lon });
        setIsHydrated(true);

        fetch(`/api/weather?lat=${lat}&lon=${lon}`)
          .then((res) => res.json())
          .then((data) => {
            if (data?.location && data?.country) {
              setLocationName(`${data.location}, ${data.country}`);
            }
          })
          .catch(() => {
            setLocationName(`${lat.toFixed(2)}, ${lon.toFixed(2)}`);
          });
      },
      () => {
        setIsHydrated(true);
      },
      { timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ location, name: locationName }),
      );
    }
  }, [location, locationName, isHydrated]);

  const setLocation = useCallback((coords: Coordinates, name?: string) => {
    setLocationState(coords);
    if (name) {
      setLocationName(name);
    }
  }, []);

  const selectCity = useCallback((city: CitySearchResult) => {
    setLocationState({
      lat: city.lat,
      lon: city.lon,
    });
    setLocationName(city.name);
  }, []);

  return (
    <LocationContext.Provider
      value={{ location, locationName, setLocation, selectCity }}
    >
      {children}
    </LocationContext.Provider>
  );
}

/**
 * Hook para acceder al contexto de ubicación
 */
export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error("useLocation must be used within a LocationProvider");
  }
  return context;
}
