"use client";

import type { AirQuality } from "@/lib/types/weather.types";
import { MetricCard } from "./MetricCard";

interface AQIDetailCardProps {
  aqi: AirQuality;
}

/**
 * Tarjeta especializada para mostrar AQI con desglose de contaminantes
 * Incluye gráfico de barras simple para visualizar componentes
 */
export function AQIDetailCard({ aqi }: AQIDetailCardProps) {
  const maxValues = {
    pm2_5: 35, // Nivel "Insalubre para grupos sensibles"
    pm10: 75, // Nivel "Moderado"
    o3: 100, // Nivel "Moderado"
    no2: 60, // Nivel "Moderado"
    co: 5000, // Nivel "Moderado"
  };

  const getBarHeight = (value: number, max: number): number => {
    const percentage = (value / max) * 100;
    return Math.max(Math.min(percentage, 100), value > 0 ? 10 : 0);
  };

  const components = [
    {
      name: "PM2.5",
      value: aqi.components.pm2_5,
      height: getBarHeight(aqi.components.pm2_5, maxValues.pm2_5),
    },
    {
      name: "PM10",
      value: aqi.components.pm10,
      height: getBarHeight(aqi.components.pm10, maxValues.pm10),
    },
    {
      name: "O₃",
      value: aqi.components.o3,
      height: getBarHeight(aqi.components.o3, maxValues.o3),
    },
    {
      name: "NO₂",
      value: aqi.components.no2,
      height: getBarHeight(aqi.components.no2, maxValues.no2),
    },
    {
      name: "CO",
      value: Math.round(aqi.components.co / 100) / 10,
      height: getBarHeight(aqi.components.co, maxValues.co),
    },
  ];

  const getAQIColor = (value: number): string => {
    if (value <= 50) return "bg-green-500";
    if (value <= 100) return "bg-lime-500";
    if (value <= 150) return "bg-tertiary";
    if (value <= 200) return "bg-orange-500";
    if (value <= 300) return "bg-red-500";
    return "bg-purple-500";
  };

  const getStatusBadgeColor = (status: string): string => {
    if (status === "EXCELENTE") return "bg-green-100 text-green-700";
    if (status === "BUENA") return "bg-lime-100 text-lime-700";
    if (status === "MODERADA")
      return "bg-tertiary-container text-on-tertiary-container";
    if (status === "MALA") return "bg-orange-100 text-orange-700";
    if (status === "MUY MALA") return "bg-red-100 text-red-700";
    return "bg-purple-100 text-purple-700";
  };

  return (
    <MetricCard
      title="Índice de Calidad del Aire"
      value=""
      icon="air"
      colSpan={2}
    >
      {/* Header con badge */}
      <div className="flex justify-between items-center mb-4">
        <p className="text-sm text-on-surface-variant">
          Contaminante Principal:{" "}
          <span className="font-semibold">{aqi.pollutant}</span>
        </p>
        <div
          className={`px-3 py-1 rounded text-xs font-bold uppercase ${getStatusBadgeColor(
            aqi.status,
          )}`}
        >
          {aqi.status}
        </div>
      </div>

      <div className="flex items-end gap-8">
        <div className="flex flex-col flex-shrink-0">
          <span className="text-5xl font-headline font-bold text-on-surface leading-none">
            {aqi.value}
          </span>
          <span className="text-xs text-on-surface-variant uppercase font-semibold mt-2">
            US AQI
          </span>
        </div>

        <div className="flex-1 flex gap-2" style={{ height: "120px" }}>
          {components.map((component, index) => {
            const isHighest = components.every(
              (c) => component.height >= c.height,
            );
            const barColor = isHighest ? getAQIColor(aqi.value) : "bg-gray-300";

            return (
              <div key={index} className="flex-1 flex flex-col gap-2">
                <div className="w-full flex-1 bg-gray-200 rounded relative">
                  <div
                    className={`absolute bottom-0 left-0 right-0 ${barColor} rounded transition-all duration-500`}
                    style={{
                      height: `${component.height}%`,
                    }}
                    title={`${component.name}: ${component.value.toFixed(1)}`}
                  />
                </div>
                {/* Label */}
                <span className="text-[10px] text-on-surface-variant font-semibold text-center">
                  {component.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </MetricCard>
  );
}
