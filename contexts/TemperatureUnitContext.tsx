"use client";

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';

type TemperatureUnit = 'C' | 'F';

interface TemperatureUnitContextType {
  unit: TemperatureUnit;
  toggleUnit: () => void;
  formatTemp: (celsius: number) => number;
}

const TemperatureUnitContext = createContext<TemperatureUnitContextType | undefined>(undefined);

const STORAGE_KEY = 'zonda-temp-unit';

export function TemperatureUnitProvider({ children }: { children: ReactNode }) {
  const [unit, setUnit] = useState<TemperatureUnit>('C');

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'F') setUnit('F');
  }, []);

  const toggleUnit = useCallback(() => {
    setUnit((prev) => {
      const next = prev === 'C' ? 'F' : 'C';
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const formatTemp = useCallback((celsius: number) => {
    if (unit === 'F') return Math.round(celsius * 9 / 5 + 32);
    return celsius;
  }, [unit]);

  return (
    <TemperatureUnitContext.Provider value={{ unit, toggleUnit, formatTemp }}>
      {children}
    </TemperatureUnitContext.Provider>
  );
}

export function useTemperatureUnit() {
  const context = useContext(TemperatureUnitContext);
  if (!context) throw new Error('useTemperatureUnit must be used within TemperatureUnitProvider');
  return context;
}
