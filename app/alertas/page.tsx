"use client";

import { useLocation } from "@/contexts/LocationContext";
import { useWeather } from "@/hooks/useWeather";
import { useAirQuality } from "@/hooks/useAirQuality";
import { useUVIndex } from "@/hooks/useUVIndex";
import { generateAlerts, getHighPriorityAlert } from "@/lib/utils/alertsEngine";
import { generateLifestyleTips } from "@/lib/utils/lifestyleTips";
import { AlertBanner } from "@/components/AlertBanner";
import { AQIDetailCard } from "@/components/AQIDetailCard";
import { MetricCard } from "@/components/MetricCard";
import { LifestyleTipCard } from "@/components/LifestyleTipCard";
import { DashboardHeroSkeleton } from "@/components/SkeletonLoader";
import { ErrorState } from "@/components/ErrorState";
import { useMemo } from "react";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import dynamic from "next/dynamic";

const LocalRadar = dynamic(
  () =>
    import("@/components/LocalRadar").then((mod) => ({
      default: mod.LocalRadar,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 bg-surface-container rounded-xl animate-pulse flex items-center justify-center">
        <span className="text-on-surface-variant text-sm">
          Cargando mapa...
        </span>
      </div>
    ),
  },
);

export default function AlertsPage() {
  const { location, locationName } = useLocation();
  const { unit, formatTemp } = useTemperatureUnit();

  const {
    data: weather,
    isLoading: weatherLoading,
    error: weatherError,
    refetch: refetchWeather,
  } = useWeather({
    lat: location.lat,
    lon: location.lon,
  });

  const {
    data: aqi,
    isLoading: aqiLoading,
    error: aqiError,
    refetch: refetchAQI,
  } = useAirQuality({
    lat: location.lat,
    lon: location.lon,
  });

  const {
    data: uv,
    isLoading: uvLoading,
    error: uvError,
    refetch: refetchUV,
  } = useUVIndex({
    lat: location.lat,
    lon: location.lon,
  });

  const alerts = useMemo(
    () => generateAlerts(weather, aqi, uv),
    [weather, aqi, uv],
  );
  const highPriorityAlert = useMemo(
    () => getHighPriorityAlert(alerts),
    [alerts],
  );
  const remainingAlerts = useMemo(
    () => alerts.filter((alert) => alert.id !== highPriorityAlert?.id),
    [alerts, highPriorityAlert],
  );
  const lifestyleTips = useMemo(
    () => generateLifestyleTips(weather, aqi, uv, formatTemp, unit),
    [weather, aqi, uv, formatTemp, unit],
  );

  const isLoading = weatherLoading || aqiLoading || uvLoading;
  const hasError = weatherError || aqiError || uvError;

  const handleRetry = () => {
    refetchWeather();
    refetchAQI();
    refetchUV();
  };

  const dewPoint = weather
    ? Math.round(weather.temperature - (100 - weather.humidity) / 5)
    : null;

  return (
    <>
      <main className="pt-32 pb-20 px-8 max-w-[1440px] mx-auto">
        {/* Hero Header */}
        <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="text-primary font-bold tracking-widest uppercase text-xs mb-2 block">
              Alertas Meteorológicas
            </span>
            <h1 className="font-[family-name:var(--font-manrope)] text-4xl md:text-5xl font-extrabold text-on-surface tracking-tighter">
              Alertas y Detalles
            </h1>
            <p className="text-on-surface-variant mt-2 text-lg">
              {locationName}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleRetry}
              disabled={isLoading}
              className="px-5 py-2.5 bg-primary text-on-primary text-sm font-bold rounded-lg transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Actualizando..." : "Actualizar Datos"}
            </button>
          </div>
        </header>

        {/* Loading state */}
        {isLoading && (
          <div className="space-y-8">
            <DashboardHeroSkeleton />
          </div>
        )}

        {/* Error state */}
        {hasError && !isLoading && (
          <ErrorState
            message="Error al cargar los datos meteorológicos"
            onRetry={handleRetry}
          />
        )}

        {/* Content */}
        {!isLoading && !hasError && weather && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Main Column: Alerts + Metrics */}
            <div className="lg:col-span-8 space-y-8">
              {/* High Priority Alert Banner */}
              {highPriorityAlert && <AlertBanner alert={highPriorityAlert} />}

              {/* Complete sorted alert list */}
              {remainingAlerts.length > 0 && (
                <div className="space-y-4">
                  {remainingAlerts.map((alert) => (
                    <AlertBanner key={alert.id} alert={alert} />
                  ))}
                </div>
              )}

              {/* No alerts message */}
              {alerts.length === 0 && (
                <div className="bg-surface-container-low rounded-xl p-8 text-center">
                  <span
                    className="material-symbols-outlined text-6xl text-on-surface-variant mb-4"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    check_circle
                  </span>
                  <h3 className="headline-md mb-2">Sin Alertas Activas</h3>
                  <p className="body-md text-on-surface-variant">
                    Las condiciones meteorológicas actuales no requieren
                    precauciones especiales.
                  </p>
                </div>
              )}

              {/* Metrics Grid */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Air Quality Index */}
                {aqi && <AQIDetailCard aqi={aqi} />}

                {/* UV Index */}
                {uv && (
                  <MetricCard
                    title="Índice UV"
                    value={uv.value}
                    unit={`/ ${uv.maxValue}`}
                    subtitle={
                      uv.isApproximation
                        ? `${uv.recommendation} (Valor estimado)`
                        : uv.recommendation
                    }
                    icon="wb_sunny"
                    iconFilled
                    iconColor="text-tertiary-fixed-dim"
                  >
                    <div className="w-full h-2 bg-surface-container rounded-full mt-8 relative">
                      <div
                        className="absolute top-0 left-0 h-full bg-gradient-to-r from-tertiary-fixed to-tertiary rounded-full"
                        style={{
                          width: `${Math.min((uv.value / uv.maxValue) * 100, 100)}%`,
                        }}
                      ></div>
                    </div>
                    {uv.isApproximation && (
                      <p className="text-xs text-on-surface-variant italic mt-4">
                        * Valor calculado basado en hora del día, cobertura de
                        nubes y ubicación
                      </p>
                    )}
                  </MetricCard>
                )}

                {/* Humidity */}
                <MetricCard
                  title="Humedad"
                  value={weather.humidity}
                  unit="%"
                  subtitle={
                    dewPoint
                      ? `Punto de rocío: ${formatTemp(dewPoint)}°${unit}`
                      : undefined
                  }
                  icon="humidity_percentage"
                  iconFilled
                  iconColor="text-secondary"
                />

                {/* Visibility */}
                <MetricCard
                  title="Visibilidad"
                  value={weather.visibility}
                  unit="km"
                  subtitle={
                    weather.visibility <= 0.8
                      ? "Niebla densa afecta la visibilidad"
                      : weather.visibility < 3
                        ? "Neblina ligera afecta objetos distantes"
                        : "Condiciones claras"
                  }
                  icon="visibility"
                  iconFilled
                  iconColor="text-secondary"
                />

                {/* Pressure */}
                <MetricCard
                  title="Presión Atmosférica"
                  value={weather.pressure}
                  unit="hPa"
                  subtitle={undefined}
                  icon="compress"
                  iconFilled
                  iconColor="text-secondary"
                  trend={
                    weather.pressure < 1013
                      ? "down"
                      : weather.pressure > 1013
                        ? "up"
                        : "stable"
                  }
                  trendLabel={
                    weather.pressure < 1013
                      ? "Bajando"
                      : weather.pressure > 1013
                        ? "Subiendo"
                        : "Estable"
                  }
                />
              </section>
            </div>

            {/* Sidebar: Health Tips + Map */}
            <aside className="lg:col-span-4 space-y-6">
              {/* Lifestyle Tips */}
              <section className="bg-surface-lowest rounded-xl p-6 shadow-ambient">
                <div className="flex items-center gap-2 mb-6">
                  <span className="material-symbols-outlined text-primary text-xl">
                    spa
                  </span>
                  <h3 className="font-headline font-bold text-lg">
                    Salud y Estilo de Vida
                  </h3>
                </div>

                <div className="space-y-4">
                  {lifestyleTips.map((tip) => (
                    <LifestyleTipCard key={tip.id} tip={tip} />
                  ))}
                </div>
              </section>

              {/* Local Radar */}
              <section className="bg-surface-lowest rounded-xl overflow-hidden shadow-ambient">
                <div className="p-6 pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="material-symbols-outlined text-primary text-xl"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      radar
                    </span>
                    <h3 className="font-headline font-bold text-lg">
                      Radar Local
                    </h3>
                  </div>
                  <p className="text-xs text-on-surface-variant uppercase font-semibold tracking-wide">
                    Precipitación en Vivo
                  </p>
                </div>

                <div className="px-6 pb-6">
                  <LocalRadar lat={location.lat} lon={location.lon} />
                </div>
              </section>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
