'use client';

import type { WeatherAlert } from '@/lib/types/weather.types';

interface AlertBannerProps {
  alert: WeatherAlert;
}

/**
 * Banner de alerta meteorológica severa
 * Muestra alertas de alta prioridad con diseño destacado
 */
export function AlertBanner({ alert }: AlertBannerProps) {
  const severityColors = {
    high: {
      bg: 'bg-red-50',
      border: 'border-error',
      badge: 'bg-error text-on-error',
      icon: 'bg-error text-white',
      text: 'text-error',
      metricBg: 'bg-white',
    },
    medium: {
      bg: 'bg-amber-50',
      border: 'border-tertiary',
      badge: 'bg-tertiary text-on-tertiary-container',
      icon: 'bg-tertiary text-white',
      text: 'text-tertiary-dim',
      metricBg: 'bg-white',
    },
    low: {
      bg: 'bg-blue-50',
      border: 'border-secondary',
      badge: 'bg-secondary text-on-secondary',
      icon: 'bg-secondary text-white',
      text: 'text-secondary-dim',
      metricBg: 'bg-white',
    },
  };

  const colors = severityColors[alert.severity];

  const severityLabel = {
    high: 'Alerta Activa',
    medium: 'Aviso',
    low: 'Información',
  };

  return (
    <section
      className={`${colors.bg} border-l-4 ${colors.border} rounded-xl p-6 flex gap-4 items-start relative overflow-hidden`}
    >
      {/* Icon */}
      <div className={`${colors.icon} p-3 rounded-lg flex-shrink-0`}>
        <span
          className="material-symbols-outlined text-2xl"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {alert.icon}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1">
        <div className="flex items-center gap-3 mb-2 flex-wrap">
          <span
            className={`px-2.5 py-0.5 ${colors.badge} text-[10px] font-bold rounded uppercase tracking-wider`}
          >
            {severityLabel[alert.severity]}
          </span>
          {alert.expiresIn && (
            <span className={`${colors.text} font-bold text-xs uppercase`}>
              Expira en {alert.expiresIn}
            </span>
          )}
        </div>

        <h2 className="font-headline font-bold text-lg mb-2">{alert.title}</h2>

        <p className="body-md text-on-surface-variant leading-relaxed mb-4">
          {alert.description}
        </p>

        {/* Metrics */}
        {alert.metrics && alert.metrics.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {alert.metrics.map((metric, index) => (
              <div
                key={index}
                className={`flex items-center gap-2 ${colors.metricBg} px-3 py-1.5 rounded-lg border border-outline-variant/20`}
              >
                <span className={`material-symbols-outlined ${colors.text} text-sm`}>
                  {metric.icon}
                </span>
                <span className="text-sm font-semibold text-on-surface">
                  {metric.value}
                </span>
                {metric.label && (
                  <span className="text-xs text-on-surface-variant">
                    {metric.label}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
