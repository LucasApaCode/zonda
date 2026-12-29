"use client";

import dynamic from "next/dynamic";
import { useWeather } from "@/hooks/useWeather";
import { useForecast } from "@/hooks/useForecast";
import { useAirQuality } from "@/hooks/useAirQuality";
import {
  DashboardHeroSkeleton,
  HourlyForecastSkeleton,
  MetricCardSkeleton,
} from "@/components/SkeletonLoader";
import { ErrorState, InlineError } from "@/components/ErrorState";
import { useLocation } from "@/contexts/LocationContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";

const WeatherMap = dynamic(() => import("@/components/WeatherMap"), {
  ssr: false,
  loading: () => (
    <div className="relative h-[400px] rounded-xl overflow-hidden bg-surface-variant animate-pulse">
      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/10 flex items-center justify-center">
        <div className="text-center text-on-surface-variant">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-surface-high"></div>
          <div className="h-4 w-32 bg-surface-high rounded mx-auto mb-2"></div>
          <div className="h-3 w-24 bg-surface-high rounded mx-auto opacity-70"></div>
        </div>
      </div>
    </div>
  ),
});

export default function Home() {
  const { location } = useLocation();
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
    data: forecast,
    isLoading: forecastLoading,
    error: forecastError,
    refetch: refetchForecast,
  } = useForecast({
    lat: location.lat,
    lon: location.lon,
  });
  const {
    data: airQuality,
    isLoading: airQualityLoading,
    error: airQualityError,
    refetch: refetchAirQuality,
  } = useAirQuality({
    lat: location.lat,
    lon: location.lon,
  });

  const formatTime = (timestamp: number, timezoneOffset: number) => {
    const date = new Date((timestamp + timezoneOffset) * 1000);
    return date.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    });
  };

  return (
    <>
      {/* Main Content Canvas */}
      <main className="pt-32 pb-20 px-4 md:px-8 max-w-[1440px] mx-auto min-h-screen">
        {weatherError && !weatherLoading && (
          <ErrorState
            message={
              weatherError.message || "No se pudo cargar el clima actual"
            }
            onRetry={refetchWeather}
          />
        )}

        {weatherLoading && !weather && <DashboardHeroSkeleton />}

        {weather && !weatherError && (
          <section className="animate-fade-in grid grid-cols-1 lg:grid-cols-12 gap-8 mb-20 items-end">
            {/* Left: Hero Temperature - 7 columns */}
            <div className="lg:col-span-7 relative">
              {/* Atmospheric Background Gradient Overlay */}
              <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary-container/20 rounded-full blur-[100px] -z-10"></div>
              <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-tertiary-fixed/10 rounded-full blur-[80px] -z-10"></div>

              <div className="flex flex-col">
                <div className="flex items-center gap-2 mb-4">
                  <span
                    className="material-symbols-outlined text-xl text-primary-fixed"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    location_on
                  </span>
                  <h2 className="font-[family-name:var(--font-manrope)] text-xl font-semibold text-on-surface">
                    {weather.location}
                    {weather.country ? `, ${weather.country}` : ""}
                  </h2>
                </div>

                <div className="flex items-start gap-8 flex-wrap md:flex-nowrap">
                  <div className="flex flex-col">
                    <span className="font-[family-name:var(--font-manrope)] text-[8rem] md:text-[10rem] leading-[0.85] font-bold tracking-tighter text-on-surface">
                      {formatTemp(weather.temperature)}°{unit}
                    </span>
                    <div className="flex items-center gap-4 mt-4 px-2">
                      <span className="text-5xl">{weather.emoji}</span>
                      <span className="font-[family-name:var(--font-manrope)] text-3xl font-semibold text-on-surface capitalize">
                        {weather.condition}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col justify-end pb-8 gap-4 ml-auto md:ml-0">
                    <div className="bg-surface-lowest glass-effect px-6 py-4 rounded-xl shadow-sm border border-white/20">
                      <p className="label-md text-on-surface-variant mb-1">
                        Sensación
                      </p>
                      <p className="text-2xl font-[family-name:var(--font-manrope)] font-bold text-on-surface">
                        {formatTemp(weather.feelsLike)}°
                      </p>
                    </div>

                    <div className="flex gap-4">
                      <div className="bg-surface-low px-4 py-3 rounded-xl flex items-center gap-3">
                        <span className="material-symbols-outlined text-base text-primary">
                          arrow_upward
                        </span>
                        <div>
                          <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-tighter leading-none">
                            Máx
                          </p>
                          <p className="font-[family-name:var(--font-manrope)] font-bold">
                            {formatTemp(weather.high)}°
                          </p>
                        </div>
                      </div>
                      <div className="bg-surface-low px-4 py-3 rounded-xl flex items-center gap-3">
                        <span className="material-symbols-outlined text-base text-secondary">
                          arrow_downward
                        </span>
                        <div>
                          <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-tighter leading-none">
                            Mín
                          </p>
                          <p className="font-[family-name:var(--font-manrope)] font-bold">
                            {formatTemp(weather.low)}°
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Secondary Metrics Grid (Bento) - 5 columns */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              {/* Air Quality - Full width */}
              {airQualityLoading && !airQuality ? (
                <div className="col-span-2">
                  <MetricCardSkeleton />
                </div>
              ) : airQualityError ? (
                <div className="col-span-2">
                  <InlineError
                    message="Error cargando calidad del aire"
                    onRetry={refetchAirQuality}
                  />
                </div>
              ) : airQuality ? (
                <div className="col-span-2 bg-surface-lowest p-6 rounded-xl shadow-ambient hover:bg-surface-bright transition-all">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="label-md text-on-surface-variant">
                      Calidad del Aire
                    </h3>
                    <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-[10px] font-bold">
                      {airQuality.status}
                    </span>
                  </div>
                  <div className="flex items-end gap-4">
                    <span className="font-[family-name:var(--font-manrope)] text-5xl font-bold">
                      {airQuality.value}
                    </span>
                    <p className="text-sm text-on-surface-variant mb-1 font-body">
                      US AQI — Contaminante principal: {airQuality.pollutant}.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Wind Speed */}
              <div className="bg-surface-lowest p-6 rounded-xl shadow-ambient hover:bg-surface-bright transition-all">
                <span className="material-symbols-outlined text-2xl text-primary mb-4 block">
                  air
                </span>
                <p className="label-md text-on-surface-variant mb-1">Viento</p>
                <p className="font-[family-name:var(--font-manrope)] text-2xl font-bold">
                  {weather.windSpeed}{" "}
                  <span className="text-sm font-normal text-on-surface-variant">
                    km/h
                  </span>
                </p>
              </div>

              {/* Humidity */}
              <div className="bg-surface-lowest p-6 rounded-xl shadow-ambient hover:bg-surface-bright transition-all">
                <span className="material-symbols-outlined text-2xl text-secondary mb-4 block">
                  water_drop
                </span>
                <p className="label-md text-on-surface-variant mb-1">Humedad</p>
                <p className="font-[family-name:var(--font-manrope)] text-2xl font-bold">
                  {weather.humidity}{" "}
                  <span className="text-sm font-normal text-on-surface-variant">
                    %
                  </span>
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 24-Hour Forecast Section */}
        <section className="mt-20">
          <div className="flex items-center justify-between mb-8 px-2">
            <h3 className="font-[family-name:var(--font-manrope)] text-2xl font-bold text-on-surface">
              Pronóstico por Hora
            </h3>
            <a
              href="/pronostico"
              className="text-primary font-[family-name:var(--font-manrope)] font-bold text-sm flex items-center gap-1 hover:underline"
            >
              Ver 5 Días{" "}
              <span className="material-symbols-outlined text-base">
                chevron_right
              </span>
            </a>
          </div>

          {forecastLoading && !forecast && <HourlyForecastSkeleton />}

          {forecastError && !forecastLoading && (
            <InlineError
              message="Error cargando pronóstico por hora"
              onRetry={refetchForecast}
            />
          )}

          {forecast?.hourly && !forecastError && (
            <div className="relative">
              <div className="flex overflow-x-auto hide-scrollbar gap-4 pb-6 px-2 snap-x scrollbar-hide">
                {forecast.hourly.map((hour, index) => (
                  <div
                    key={index}
                    className={`flex-shrink-0 w-32 p-6 rounded-xl flex flex-col items-center gap-3 snap-start transition-all ${
                      hour.current
                        ? "bg-primary-container"
                        : "bg-surface-lowest hover:bg-surface-bright"
                    }`}
                  >
                    <p
                      className={`text-[10px] font-bold uppercase tracking-widest ${
                        hour.current
                          ? "text-on-primary-container"
                          : "text-on-surface-variant"
                      }`}
                    >
                      {hour.time}
                    </p>
                    <span className="text-4xl">{hour.emoji}</span>
                    <p
                      className={`font-[family-name:var(--font-manrope)] text-2xl font-bold ${
                        hour.current
                          ? "text-on-primary-container"
                          : "text-on-surface"
                      }`}
                    >
                      {formatTemp(hour.temp)}°
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Dynamic Visualization Section */}
        <section className="mt-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Interactive Map Component */}
            <WeatherMap
              lat={location.lat}
              lon={location.lon}
              location={weather?.location || "Santiago"}
            />

            {/* Sun/Moon Cycle Bento Card */}
            {weather && (
              <div className="bg-surface-low p-8 rounded-xl flex flex-col justify-between">
                <div>
                  <h3 className="label-md text-on-surface-variant mb-8">
                    Ciclo Solar
                  </h3>
                  <div className="relative h-24 w-full flex items-end">
                    <div className="absolute bottom-0 w-full h-px bg-outline-variant/30"></div>
                    <div className="absolute w-full h-24 border-t-2 border-dashed border-tertiary-fixed rounded-t-full opacity-30"></div>
                    <div className="absolute left-1/4 bottom-1/2 -ml-2 h-4 w-4 bg-tertiary-fixed rounded-full shadow-[0_0_15px_#ffd709]"></div>
                  </div>
                </div>

                <div className="flex justify-between mt-8">
                  <div className="flex items-center gap-4">
                    <span
                      className="material-symbols-outlined text-2xl text-tertiary-fixed"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      wb_sunny
                    </span>
                    <div>
                      <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-tighter">
                        Amanecer
                      </p>
                      <p className="font-[family-name:var(--font-manrope)] font-bold">
                        {formatTime(weather.sunrise, weather.timezone)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span
                      className="material-symbols-outlined text-2xl text-secondary"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      wb_twilight
                    </span>
                    <div>
                      <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-tighter">
                        Atardecer
                      </p>
                      <p className="font-[family-name:var(--font-manrope)] font-bold">
                        {formatTime(weather.sunset, weather.timezone)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Custom scrollbar hide styles */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </>
  );
}
