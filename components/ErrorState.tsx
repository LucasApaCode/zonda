import { CloudRain, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  title?: string;
}

/**
 * Componente de error con diseño "The Atmospheric Editorial"
 */
export function ErrorState({ 
  message, 
  onRetry, 
  title = 'Error al cargar datos' 
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4">
      <div className="glass-card rounded-3xl p-12 max-w-md text-center">
        {/* Icon */}
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-error/10 mb-6">
          <CloudRain size={40} className="text-error" />
        </div>

        {/* Title */}
        <h3 className="font-[family-name:var(--font-manrope)] text-2xl font-bold text-on-surface mb-3">
          {title}
        </h3>

        {/* Message */}
        <p className="text-on-surface-variant text-base mb-6">
          {message}
        </p>

        {/* Retry button */}
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 bg-primary text-on-primary font-medium px-6 py-3 rounded-full hover:bg-primary/90 transition-all shadow-sm hover:shadow-md"
          >
            <RefreshCw size={18} />
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Componente de error inline más compacto
 */
export function InlineError({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="bg-error/10 border-l-4 border-error rounded-lg p-4 flex items-center justify-between">
      <p className="text-error text-sm font-medium">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-error hover:text-error/80 transition-colors text-sm font-medium"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}
