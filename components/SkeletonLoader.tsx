/**
 * Componentes Skeleton para estados de carga
 * Mantienen el diseño "The Atmospheric Editorial"
 */

export function DashboardHeroSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-12 animate-pulse">
      {/* Left: Main Weather */}
      <div className="xl:col-span-7 flex flex-col justify-between">
        {/* Large temperature skeleton */}
        <div className="mb-6">
          <div className="h-48 w-64 bg-surface-high rounded-2xl mb-4"></div>
          <div className="h-8 w-48 bg-surface-high rounded-lg"></div>
        </div>

        {/* Cards grid skeleton */}
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-surface-low rounded-2xl p-6 h-32"></div>
          ))}
        </div>
      </div>

      {/* Right: Metrics */}
      <div className="xl:col-span-5 grid grid-cols-2 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-surface-low rounded-2xl p-6 h-40"></div>
        ))}
      </div>
    </div>
  );
}

export function HourlyForecastSkeleton() {
  return (
    <div className="mb-12 animate-pulse">
      <div className="h-8 w-48 bg-surface-high rounded-lg mb-6"></div>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {[...Array(9)].map((_, i) => (
          <div
            key={i}
            className="flex-shrink-0 w-32 bg-surface-low rounded-2xl p-4 h-40"
          ></div>
        ))}
      </div>
    </div>
  );
}

export function DailyForecastSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="bg-surface-low rounded-xl p-4 h-20"></div>
      ))}
    </div>
  );
}

export function MetricCardSkeleton() {
  return (
    <div className="bg-surface-low rounded-2xl p-6 animate-pulse">
      <div className="h-4 w-20 bg-surface-high rounded mb-4"></div>
      <div className="h-8 w-32 bg-surface-high rounded"></div>
    </div>
  );
}

export function TemperatureTrendSkeleton() {
  const heights = [65, 70, 55, 80, 60, 75, 50];

  return (
    <div className="bg-surface-low rounded-3xl p-8 animate-pulse">
      <div className="h-6 w-48 bg-surface-high rounded mb-8"></div>
      <div className="flex items-end justify-between gap-4 h-64">
        {heights.map((height, i) => (
          <div
            key={i}
            className="flex-1 bg-surface-high rounded-lg"
            style={{ height: `${height}%` }}
          ></div>
        ))}
      </div>
    </div>
  );
}
