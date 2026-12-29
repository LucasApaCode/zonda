"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface FavoriteCity {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
}

export type FavoriteCityInput = Omit<FavoriteCity, "id"> & { id?: string };

const STORAGE_KEY = "zonda-favorites";
const CHANGE_EVENT = "zonda-favorites-change";

const EMPTY: FavoriteCity[] = [];

let cachedRaw: string | null | undefined;
let cachedFavorites: FavoriteCity[] = EMPTY;
// Mutaciones locales que todavía no pudieron persistirse (cuota, modo privado):
// se reaplican sobre lo que haya en storage sin reintroducir lo que otra
// pestaña haya podido borrar.
const pendingAdds = new Map<string, FavoriteCity>();
const pendingRemoves = new Set<string>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseFavorites(raw: string | null): FavoriteCity[] {
  if (raw === null) return EMPTY;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY;
  }

  if (!Array.isArray(parsed)) return EMPTY;

  const favorites: FavoriteCity[] = [];
  for (const item of parsed) {
    if (!isRecord(item)) continue;

    const { id, name, country, lat, lon } = item;
    if (
      typeof id !== "string" ||
      typeof name !== "string" ||
      typeof country !== "string" ||
      typeof lat !== "number" ||
      !Number.isFinite(lat) ||
      typeof lon !== "number" ||
      !Number.isFinite(lon)
    ) {
      continue;
    }

    favorites.push({ id, name, country, lat, lon });
  }

  return favorites.length === 0 ? EMPTY : favorites;
}

function applyPending(stored: FavoriteCity[]): FavoriteCity[] {
  if (pendingAdds.size === 0 && pendingRemoves.size === 0) return stored;

  const merged = stored.filter((item) => !pendingRemoves.has(item.id));
  for (const pending of pendingAdds.values()) {
    if (!merged.some((item) => item.id === pending.id)) {
      merged.push(pending);
    }
  }
  return merged;
}

function readFavorites(): FavoriteCity[] {
  if (typeof window === "undefined") return EMPTY;

  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.error("[useFavorites] Error reading from localStorage:", error);
    return cachedFavorites;
  }

  if (cachedRaw === raw) return cachedFavorites;

  const next = applyPending(parseFavorites(raw));
  cachedRaw = raw;
  cachedFavorites = next;
  return next;
}

function writeFavorites(next: FavoriteCity[]): void {
  cachedFavorites = next;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    pendingAdds.clear();
    pendingRemoves.clear();
  } catch (error) {
    console.error("[useFavorites] Error saving to localStorage:", error);
    // Las operaciones pendientes se conservan para reaplicarse sobre storage;
    // invalidamos el snapshot cacheado para recalcularlo una sola vez.
    cachedRaw = undefined;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getServerSnapshot(): FavoriteCity[] {
  return EMPTY;
}

function makeFavoriteId(lat: number, lon: number): string {
  return `${lat.toFixed(4)},${lon.toFixed(4)}`;
}

export function useFavorites() {
  const favorites = useSyncExternalStore(
    subscribe,
    readFavorites,
    getServerSnapshot,
  );

  const addFavorite = useCallback((city: FavoriteCityInput) => {
    const id = makeFavoriteId(city.lat, city.lon);
    const favorite: FavoriteCity = {
      id,
      name: city.name,
      country: city.country,
      lat: city.lat,
      lon: city.lon,
    };
    pendingRemoves.delete(id);
    pendingAdds.set(id, favorite);
    cachedRaw = undefined;
    const current = readFavorites();
    writeFavorites([
      ...current.filter((item) => item.id !== id),
      favorite,
    ]);
  }, []);

  const removeFavorite = useCallback((id: string) => {
    pendingAdds.delete(id);
    pendingRemoves.add(id);
    cachedRaw = undefined;
    const current = readFavorites();
    writeFavorites(current.filter((item) => item.id !== id));
  }, []);

  const isFavorite = useCallback(
    (id: string) => favorites.some((item) => item.id === id),
    [favorites],
  );

  return { favorites, addFavorite, removeFavorite, isFavorite };
}
