"use client";

import { useForecast } from "@/hooks/useForecast";
import { useUVIndex } from "@/hooks/useUVIndex";
import {
  DailyForecastSkeleton,
  TemperatureTrendSkeleton,
  MetricCardSkeleton,
} from "@/components/SkeletonLoader";
import { ErrorState } from "@/components/ErrorState";
import { useLocation } from "@/contexts/LocationContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import type { ForecastData } from "@/lib/types/weather.types";

function getAxisTicks(
  daily: ForecastData["daily"],
  formatTemp: (celsius: number) => number,
): number[] {
  const temps = daily.flatMap((day) => [
    formatTemp(day.temp.high),
    formatTemp(day.temp.low),
  ]);

  const min = Math.floor(Math.min(...temps));
  const max = Math.ceil(Math.max(...temps));
  const paddedMin = min === max ? min - 1 : min;
  const paddedMax = min === max ? max + 1 : max;

  const roughStep = (paddedMax - paddedMin) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  const niceStep =
    [1, 2, 5, 10].find((candidate) => candidate >= normalized) ?? 10;
  const step = Math.max(1, niceStep * magnitude);

  const axisMin = Math.floor(paddedMin / step) * step;
  const axisMax = Math.ceil(paddedMax / step) * step;

  const ticks: number[] = [];
  for (let value = axisMax; value >= axisMin - 1e-6; value -= step) {
    ticks.push(Math.round(value));
  }

  return ticks.length > 1 ? ticks : [axisMax, axisMin];
}

export default function PronosticoPage() {
  const { location, locationName } = useLocation();
  const { formatTemp } = useTemperatureUnit();

  const {
    data: forecast,
    isLoading,
    error,
    refetch,
  } = useForecast({
    lat: location.lat,
    lon: location.lon,
  });

  const {
    data: uv,
    error: uvError,
    refetch: refetchUV,
  } = useUVIndex({ lat: location.lat, lon: location.lon });

  const calculateAverages = () => {
    if (!forecast?.daily || forecast.daily.length === 0) return null;

    const avgHumidity = Math.round(
      forecast.daily.reduce((sum, day) => sum + day.humidity, 0) /
        forecast.daily.length,
    );
    const avgWindSpeed = Math.round(
      forecast.daily.reduce((sum, day) => sum + day.windSpeed, 0) /
        forecast.daily.length,
    );

    return { avgHumidity, avgWindSpeed };
  };

  const averages = calculateAverages();

  const getTemperatureTrendData = () => {
    if (!forecast?.daily) return [];

    const temps = forecast.daily.flatMap((day) => [
      day.temp.high,
      day.temp.low,
    ]);
    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const tempRange = maxTemp - minTemp || 1;

    return forecast.daily.map((day) => ({
      day: day.day,
      highPercent: ((day.temp.high - minTemp) / tempRange) * 50 + 25,
      lowPercent: ((day.temp.low - minTemp) / tempRange) * 50 + 25,
    }));
  };

  const trendData = getTemperatureTrendData();
  const axisTicks =
    forecast?.daily && forecast.daily.length > 0
      ? getAxisTicks(forecast.daily, formatTemp)
      : [];

  const updatedAtTimestamp =
    forecast?.hourly?.[0]?.timestamp ??
    forecast?.daily?.[0]?.timestamp ??
    null;

  const formatUpdatedAt = (timestamp: number, timezoneOffset: number) =>
    new Date((timestamp + timezoneOffset) * 1000).toLocaleTimeString("es-CL", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    });

  return (
    <>
      {/* Main Content */}
      <main className="pt-32 pb-20 px-8 max-w-[1440px] mx-auto">
        {/* Hero Header */}
        <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="text-primary font-bold tracking-widest uppercase text-xs mb-2 block">
              Pronóstico Extendido
            </span>
            <h1 className="font-[family-name:var(--font-manrope)] text-4xl md:text-5xl font-extrabold text-on-surface tracking-tighter">
              Pronóstico de 5 Días
            </h1>
            <p className="text-on-surface-variant mt-2 text-lg">
              {forecast
                ? forecast.country
                  ? `${forecast.location}, ${forecast.country}`
                  : forecast.location
                : locationName}
            </p>
          </div>
          <div className="flex gap-3">
            {updatedAtTimestamp !== null && forecast && (
              <div className="bg-surface-low px-4 py-2 rounded-full flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-tertiary-fixed"></span>
                <span className="text-sm font-semibold">
                  Actualizado a las{" "}
                  {formatUpdatedAt(updatedAtTimestamp, forecast.timezone)}
                </span>
              </div>
            )}
          </div>
        </header>

        {error && !isLoading && (
          <ErrorState
            message={
              error.message || "No se pudo cargar el pronóstico extendido"
            }
            onRetry={refetch}
          />
        )}

        {isLoading && !forecast && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-8">
              <TemperatureTrendSkeleton />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <MetricCardSkeleton />
                <MetricCardSkeleton />
                <MetricCardSkeleton />
              </div>
            </div>
            <div className="lg:col-span-4">
              <DailyForecastSkeleton />
            </div>
          </div>
        )}

        {forecast && forecast.daily && !error && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Trend Analysis & Graph */}
            <div className="lg:col-span-8 space-y-8">
              {/* Temperature Trend Graph Card */}
              <section className="bg-surface-lowest rounded-xl p-8 shadow-ambient">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="font-[family-name:var(--font-manrope)] text-xl font-bold">
                    Tendencia de Temperatura
                  </h2>
                  <div className="flex gap-4 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-primary"></span>{" "}
                      Máxima
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-secondary-fixed"></span>{" "}
                      Mínima
                    </div>
                  </div>
                </div>

                {/* Temperature Graph */}
                <div className="relative h-64 flex items-end justify-between px-2 gap-2">
                  {/* Vertical Axis labels */}
                  <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-[10px] text-on-surface-variant font-bold h-full pr-4 border-r border-outline-variant/10">
                    {axisTicks.map((tick) => (
                      <span key={tick}>{tick}°</span>
                    ))}
                  </div>

                  {/* Graph Bars */}
                  <div className="flex-1 flex items-end justify-around ml-8 h-full">
                    {trendData.map((data, index) => (
                      <div
                        key={index}
                        className="group relative flex flex-col items-center flex-1 h-full justify-end"
                      >
                        <div
                          className="w-2 bg-gradient-to-br from-primary to-primary-container rounded-full"
                          style={{ height: `${data.highPercent}%` }}
                        ></div>
                        <div
                          className="w-2 bg-secondary-fixed rounded-full mt-1"
                          style={{ height: `${data.lowPercent}%` }}
                        ></div>
                        <span className="text-[10px] mt-4 font-bold text-on-surface-variant">
                          {data.day}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Detailed Breakdown Cards */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Avg Humidity */}
                <div className="bg-surface-lowest p-6 rounded-xl shadow-ambient hover:bg-surface-bright transition-all">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="material-symbols-outlined text-2xl text-primary">
                      water_drop
                    </span>
                    <span className="label-md text-on-surface-variant">
                      Humedad Promedio
                    </span>
                  </div>
                  <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold">
                    {averages?.avgHumidity || "--"}%
                  </div>
                  <p className="text-xs text-on-surface-variant mt-2 font-medium">
                    {averages && averages.avgHumidity > 70
                      ? "Niveles altos de humedad"
                      : "Niveles moderados de humedad"}
                  </p>
                </div>

                {/* UV Index */}
                <div className="bg-surface-lowest p-6 rounded-xl shadow-ambient hover:bg-surface-bright transition-all">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="material-symbols-outlined text-2xl text-tertiary-fixed">
                      wb_sunny
                    </span>
                    <span className="label-md text-on-surface-variant">
                      Índice UV
                    </span>
                  </div>
                  <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold">
                    {uv ? uv.value : "--"}
                    <span className="text-sm font-medium opacity-50 ml-1">
                      {uv ? `/ ${uv.maxValue}` : ""}
                    </span>
                  </div>
                  {uvError ? (
                    <div className="mt-2 flex items-center gap-2">
                      <p className="text-xs text-error font-medium">
                        No se pudo cargar el índice UV
                      </p>
                      <button
                        type="button"
                        onClick={() => refetchUV()}
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        Reintentar
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-on-surface-variant mt-2 font-medium">
                      {uv
                        ? uv.isApproximation
                          ? `${uv.recommendation} (estimado)`
                          : uv.recommendation
                        : "Cargando..."}
                    </p>
                  )}
                </div>

                {/* Wind Flow */}
                <div className="bg-surface-lowest p-6 rounded-xl shadow-ambient hover:bg-surface-bright transition-all">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="material-symbols-outlined text-2xl text-secondary">
                      air
                    </span>
                    <span className="label-md text-on-surface-variant">
                      Viento Promedio
                    </span>
                  </div>
                  <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold">
                    {averages?.avgWindSpeed || "--"}{" "}
                    <span className="text-sm font-medium opacity-50">km/h</span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-2 font-medium">
                    {averages && averages.avgWindSpeed > 20
                      ? "Vientos moderados"
                      : "Brisa ligera esperada"}
                  </p>
                </div>
              </section>

            </div>

            {/* Right Column: Vertical 5-Day List */}
            <div className="lg:col-span-4 bg-surface-lowest rounded-xl overflow-hidden shadow-ambient">
              <div className="p-6 border-b border-surface-low">
                <h2 className="font-[family-name:var(--font-manrope)] text-xl font-bold">
                  Desglose Diario
                </h2>
              </div>

              <div className="divide-y-0">
                {forecast.daily.map((day, index) => (
                  <div
                    key={index}
                    className={`p-4 md:p-6 flex items-center justify-between hover:bg-surface-low transition-all cursor-pointer ${
                      day.highlighted ? "bg-primary-container/20" : ""
                    }`}
                  >
                    <div className="w-12">
                      <span
                        className={`block text-xs font-bold ${
                          day.highlighted ? "text-primary" : "text-on-surface"
                        }`}
                      >
                        {day.day}
                      </span>
                      <span className="block text-sm font-medium text-on-surface-variant">
                        {day.date}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 flex-1 justify-center">
                      <span className="text-3xl">{day.emoji}</span>
                      <div className="flex flex-col items-center">
                        <span className="text-xs font-bold text-secondary">
                          {day.precipitation}%
                        </span>
                        <span className="material-symbols-outlined text-sm text-secondary">
                          water_drop
                        </span>
                      </div>
                    </div>

                    <div className="w-20 text-right">
                      <span className="text-lg font-bold">
                        {formatTemp(day.temp.high)}°
                      </span>
                      <span className="text-sm font-medium text-on-surface-variant ml-2">
                        {formatTemp(day.temp.low)}°
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
