"use client";

import type { ReactNode } from "react";

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: string;
  trend?: "up" | "down" | "stable";
  trendLabel?: string;
  iconFilled?: boolean;
  iconColor?: string;
  colSpan?: 1 | 2;
  children?: ReactNode;
}

/**
 * Tarjeta genérica de métrica meteorológica
 * Diseñada para el grid de métricas de la página de alertas
 */
export function MetricCard({
  title,
  value,
  unit,
  subtitle,
  icon,
  trend,
  trendLabel,
  iconFilled = true,
  iconColor = "text-secondary",
  colSpan = 1,
  children,
}: MetricCardProps) {
  const trendIcons = {
    up: "trending_up",
    down: "trending_down",
    stable: "trending_flat",
  };

  const trendColors = {
    up: "text-error",
    down: "text-error",
    stable: "text-on-surface-variant",
  };

  return (
    <div
      className={`bg-surface-lowest rounded-xl p-6 shadow-ambient hover:bg-surface-bright transition-all ${
        colSpan === 2 ? "md:col-span-2" : ""
      }`}
    >
      {children ? (
        <div>{children}</div>
      ) : (
        <>
          <div className="flex items-center gap-2 mb-4">
            <span
              className={`material-symbols-outlined ${iconColor} text-xl`}
              style={iconFilled ? { fontVariationSettings: "'FILL' 1" } : {}}
            >
              {icon}
            </span>
            <h3 className="font-body font-semibold text-sm text-on-surface-variant">
              {title}
            </h3>
          </div>

          {/* Value */}
          <div className="text-4xl font-headline font-bold text-on-surface mb-1">
            {value}
            {unit && (
              <span className="text-base font-medium text-on-surface-variant ml-1">
                {unit}
              </span>
            )}
          </div>

          {/* Subtitle */}
          {subtitle && (
            <p className="text-sm text-on-surface-variant font-medium">
              {subtitle}
            </p>
          )}

          {/* Trend indicator */}
          {trend && (
            <div
              className={`flex items-center gap-1 ${trendColors[trend]} text-sm font-bold mt-2`}
            >
              <span className="material-symbols-outlined text-sm">
                {trendIcons[trend]}
              </span>
              <span>{trendLabel || trend}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
