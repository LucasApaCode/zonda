"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  useSyncExternalStore,
  ReactNode,
} from "react";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import type { Coordinates, CitySearchResult } from "@/lib/types/weather.types";

interface LocationContextType {
  location: Coordinates;
  locationName: string;
  setLocation: (coords: Coordinates, name?: string) => void;
  selectCity: (city: CitySearchResult) => void;
}

interface LocationState {
  location: Coordinates;
  name: string;
}

interface LocationStore {
  storedStatus: StoredLocationRead["status"];
  getSnapshot: () => LocationState;
  getServerSnapshot: () => LocationState;
  subscribe: (listener: () => void) => () => void;
  set: (state: LocationState) => void;
}

const LocationContext = createContext<LocationContextType | undefined>(
  undefined,
);

interface LocationProviderProps {
  children: ReactNode;
}

const STORAGE_KEY = "atmospheric-location";

const DEFAULT_STATE: LocationState = {
  location: {
    lat: DEFAULT_LOCATION.lat,
    lon: DEFAULT_LOCATION.lon,
  },
  name: DEFAULT_LOCATION.name,
};

type StoredLocationRead =
  | { status: "valid"; state: LocationState }
  | { status: "invalid" }
  | { status: "absent" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStoredLocation(): StoredLocationRead {
  if (typeof window === "undefined") return { status: "absent" };

  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.error("[LocationContext] Error reading localStorage:", error);
    return { status: "absent" };
  }

  if (raw === null) return { status: "absent" };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { status: "invalid" };

    const { location, name } = parsed;
    if (!isRecord(location)) return { status: "invalid" };

    const { lat, lon } = location;
    if (
      typeof lat !== "number" ||
      !Number.isFinite(lat) ||
      typeof lon !== "number" ||
      !Number.isFinite(lon) ||
      typeof name !== "string"
    ) {
      return { status: "invalid" };
    }

    return {
      status: "valid",
      state: {
        location: { lat, lon },
        name,
      },
    };
  } catch (error) {
    console.error("[LocationContext] Error loading from localStorage:", error);
    return { status: "invalid" };
  }
}

function readPermalinkLocation(): LocationState | null {
  if (typeof window === "undefined") return null;

  const params = new URLSearchParams(window.location.search);
  const rawLat = params.get("lat");
  const rawLon = params.get("lon");
  if (rawLat === null || rawLon === null) return null;
  if (rawLat.trim() === "" || rawLon.trim() === "") return null;

  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;

  const rawName = params.get("name");
  const name =
    rawName !== null && rawName.trim() !== ""
      ? rawName
      : `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

  return { location: { lat, lon }, name };
}

function updateLocationUrl(state: LocationState): void {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);
  params.set("lat", String(state.location.lat));
  params.set("lon", String(state.location.lon));
  params.set("name", state.name);

  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  try {
    window.history.replaceState(null, "", nextUrl);
  } catch (error) {
    console.error("[LocationContext] Error updating URL:", error);
  }
}

function createLocationStore(): LocationStore {
  const stored = readStoredLocation();
  let state: LocationState =
    stored.status === "valid" ? stored.state : DEFAULT_STATE;
  const listeners = new Set<() => void>();

  return {
    storedStatus: stored.status,
    getSnapshot: () => state,
    getServerSnapshot: () => DEFAULT_STATE,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      state = next;
      updateLocationUrl(next);
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ location: next.location, name: next.name }),
        );
      } catch (error) {
        console.error("[LocationContext] Error saving to localStorage:", error);
      }
      listeners.forEach((listener) => listener());
    },
  };
}

/**
 * Provider para el estado global de ubicación
 * Persiste en localStorage para mantener entre navegaciones
 */
export function LocationProvider({ children }: LocationProviderProps) {
  const [store] = useState(createLocationStore);
  // Se captura el permalink en el primer render, antes de que la URL se
  // sincronice con la ubicación activa, para no confundir un enlace entrante
  // con el estado que nosotros mismos escribimos.
  const [initialPermalink] = useState<LocationState | null>(() =>
    readPermalinkLocation(),
  );
  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );

  // Si el provider arranca con una ubicación guardada válida, la URL también
  // debe reflejarla (el setter no corre en ese caso). Con estado ausente no se
  // escribe la URL para no convertir la ubicación por defecto en un permalink
  // que impida reintentar la geolocalización.
  useEffect(() => {
    if (store.storedStatus === "valid") {
      updateLocationUrl(store.getSnapshot());
    }
  }, [store, initialPermalink]);
  const selectionTokenRef = useRef(0);

  useEffect(() => {
    if (store.storedStatus === "invalid") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        console.error("[LocationContext] Error clearing localStorage:", error);
      }
    }

    const permalink = initialPermalink;
    if (permalink !== null) {
      selectionTokenRef.current += 1;
      store.set(permalink);
      return;
    }

    if (store.storedStatus !== "absent") return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    const token = ++selectionTokenRef.current;
    const controller = new AbortController();
    let cancelled = false;
    let nameLookupTimeout: ReturnType<typeof setTimeout> | null = null;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled || token !== selectionTokenRef.current) return;

        const { latitude: lat, longitude: lon } = position.coords;
        const fallbackName = `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

        // Las coordenadas se comprometen de inmediato: las queries de clima
        // arrancan con la ubicación del dispositivo sin esperar el lookup.
        store.set({ location: { lat, lon }, name: fallbackName });

        nameLookupTimeout = setTimeout(() => controller.abort(), 8000);

        fetch(`/api/weather?lat=${lat}&lon=${lon}`, {
          signal: controller.signal,
        })
          .then((res) => {
            if (cancelled || token !== selectionTokenRef.current) return null;
            if (!res.ok) return null;
            return res.json();
          })
          .then((data) => {
            if (cancelled || token !== selectionTokenRef.current) return;
            if (data === null) return;

            const name =
              data?.location && data?.country
                ? `${data.location}, ${data.country}`
                : fallbackName;

            store.set({ location: { lat, lon }, name });
          })
          .catch(() => {
            // Un fallo o timeout del lookup deja las coordenadas ya
            // comprometidas y el nombre de respaldo en su lugar.
          })
          .finally(() => {
            if (nameLookupTimeout !== null) {
              clearTimeout(nameLookupTimeout);
              nameLookupTimeout = null;
            }
          });
      },
      (error) => {
        if (cancelled || token !== selectionTokenRef.current) return;

        // Solo la denegación explícita persiste la ubicación actual para no
        // volver a pedir geolocalización; timeouts y fallos transitorios
        // dejan el storage limpio para reintentar en el próximo montaje.
        if (error?.code !== 1) return;
        store.set(store.getSnapshot());
      },
      { timeout: 8000 },
    );

    return () => {
      cancelled = true;
      selectionTokenRef.current += 1;
      controller.abort();
      if (nameLookupTimeout !== null) {
        clearTimeout(nameLookupTimeout);
        nameLookupTimeout = null;
      }
    };
  }, [store, initialPermalink]);

  const setLocation = useCallback(
    (coords: Coordinates, name?: string) => {
      selectionTokenRef.current += 1;
      const current = store.getSnapshot();
      store.set({
        location: coords,
        name: name ?? current.name,
      });
    },
    [store],
  );

  const selectCity = useCallback(
    (city: CitySearchResult) => {
      selectionTokenRef.current += 1;
      store.set({
        location: { lat: city.lat, lon: city.lon },
        name: city.name,
      });
    },
    [store],
  );

  return (
    <LocationContext.Provider
      value={{
        location: state.location,
        locationName: state.name,
        setLocation,
        selectCity,
      }}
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
