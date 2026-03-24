'use client';

import type { LifestyleTip } from '@/lib/types/weather.types';

interface LifestyleTipCardProps {
  tip: LifestyleTip;
}

/**
 * Tarjeta de tip de salud y estilo de vida
 * Diseñada para el sidebar de la página de alertas
 */
export function LifestyleTipCard({ tip }: LifestyleTipCardProps) {
  return (
    <div className="flex gap-3 group">
      {/* Icon */}
      <div
        className={`${tip.color} p-2 rounded-lg h-fit flex-shrink-0`}
      >
        <span
          className={`material-symbols-outlined text-lg ${getCategoryIconColor(tip.category)}`}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {tip.icon}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1">
        <h4 className="font-semibold text-sm text-on-surface mb-0.5">{tip.title}</h4>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {tip.description}
        </p>
      </div>
    </div>
  );
}

/**
 * Obtiene el color del ícono según la categoría
 */
function getCategoryIconColor(category: LifestyleTip['category']): string {
  const colors: Record<LifestyleTip['category'], string> = {
    sun: 'text-tertiary',
    air: 'text-secondary',
    hydration: 'text-secondary',
    temperature: 'text-primary',
    wind: 'text-error',
    visibility: 'text-secondary',
  };

  return colors[category] || 'text-primary';
}
