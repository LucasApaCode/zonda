"use client";

import {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
  ReactNode,
} from "react";

type TemperatureUnit = "C" | "F";

interface TemperatureUnitContextType {
  unit: TemperatureUnit;
  toggleUnit: () => void;
  formatTemp: (celsius: number) => number;
}

const TemperatureUnitContext = createContext<
  TemperatureUnitContextType | undefined
>(undefined);

const STORAGE_KEY = "zonda-temp-unit";
const CHANGE_EVENT = "zonda-temp-unit-change";

function isTemperatureUnit(value: string | null): value is TemperatureUnit {
  return value === "C" || value === "F";
}

function readStoredUnit(): TemperatureUnit {
  if (typeof window === "undefined") return "C";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isTemperatureUnit(stored) ? stored : "C";
  } catch {
    return "C";
  }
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

function getServerSnapshot(): TemperatureUnit {
  return "C";
}

export function TemperatureUnitProvider({ children }: { children: ReactNode }) {
  const unit = useSyncExternalStore(subscribe, readStoredUnit, getServerSnapshot);

  const toggleUnit = useCallback(() => {
    const next: TemperatureUnit = readStoredUnit() === "C" ? "F" : "C";
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (error) {
      console.error("[TemperatureUnitContext] Error saving to localStorage:", error);
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const formatTemp = useCallback(
    (celsius: number) => {
      if (unit === "F") return Math.round((celsius * 9) / 5 + 32);
      return celsius;
    },
    [unit],
  );

  return (
    <TemperatureUnitContext.Provider value={{ unit, toggleUnit, formatTemp }}>
      {children}
    </TemperatureUnitContext.Provider>
  );
}

export function useTemperatureUnit() {
  const context = useContext(TemperatureUnitContext);
  if (!context) {
    throw new Error(
      "useTemperatureUnit must be used within TemperatureUnitProvider",
    );
  }
  return context;
}
