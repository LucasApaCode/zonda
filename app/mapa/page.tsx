"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useLocation } from "@/contexts/LocationContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useWeather } from "@/hooks/useWeather";
import { MAP_CONFIG, type WeatherLayer } from "@/lib/constants/map.constants";
import {
  CloudRain,
  Wind,
  Thermometer,
  Cloud,
  Plus,
  Minus,
  MapPin,
  Locate,
  Zap,
  AlertTriangle,
} from "lucide-react";
import type { MapViewHandle } from "./MapView";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

type LayerOption = {
  id: WeatherLayer;
  label: string;
  Icon: typeof CloudRain;
};

const LAYER_OPTIONS: LayerOption[] = [
  { id: "PRECIPITATION", label: "Precipitación", Icon: CloudRain },
  { id: "WIND", label: "Viento", Icon: Wind },
  { id: "TEMPERATURE", label: "Temperatura", Icon: Thermometer },
  { id: "CLOUDS", label: "Nubes", Icon: Cloud },
];

export default function MapaPage() {
  const { location, locationName, setLocation } = useLocation();
  const { unit, formatTemp } = useTemperatureUnit();
  const { data: weather, isLoading } = useWeather({
    lat: location.lat,
    lon: location.lon,
  });
  const [activeLayer, setActiveLayer] = useState<WeatherLayer>("PRECIPITATION");
  const [isClient, setIsClient] = useState(false);
  const mapRef = useRef<MapViewHandle>(null);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleMyLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocalización no está soportada en tu navegador");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setLocation({ lat: latitude, lon: longitude }, "Mi Ubicación");
        mapRef.current?.flyToLocation(latitude, longitude);
      },
      (error) => {
        console.error("Error obteniendo ubicación:", error);
        alert("No se pudo obtener tu ubicación");
      },
    );
  };

  if (!isClient) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="text-on-surface-variant">Cargando mapa...</div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-5rem)] mt-20 w-full relative overflow-hidden bg-surface-variant">
      {/* Mapa fullscreen */}
      <MapView
        ref={mapRef}
        center={[location.lat, location.lon]}
        zoom={MAP_CONFIG.ZOOM.DEFAULT}
        activeLayer={activeLayer}
      />

      {/* Floating UI: Layer Controls (Left Side) */}
      <div className="absolute top-6 left-8 flex flex-col gap-3 z-10">
        {/* Layer Buttons */}
        <div className="glass p-2 rounded-xl flex flex-col gap-2 shadow-sm">
          {LAYER_OPTIONS.map((layer) => {
            const isActive = activeLayer === layer.id;
            return (
              <button
                key={layer.id}
                onClick={() => setActiveLayer(layer.id)}
                className={`
                  flex items-center justify-center w-12 h-12 rounded-lg transition-all
                  ${
                    isActive
                      ? "bg-primary text-on-primary shadow-lg"
                      : "hover:bg-surface-bright text-on-surface-variant"
                  }
                `}
                title={layer.label}
              >
                <layer.Icon
                  size={20}
                  className={isActive ? "fill-current" : ""}
                />
              </button>
            );
          })}
        </div>

        {/* Map Actions */}
        <div className="glass p-2 rounded-xl flex flex-col gap-2 shadow-sm">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="flex items-center justify-center w-12 h-12 rounded-lg hover:bg-surface-bright text-on-surface-variant transition-all"
            title="Acercar"
          >
            <Plus size={20} />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="flex items-center justify-center w-12 h-12 rounded-lg hover:bg-surface-bright text-on-surface-variant transition-all"
            title="Alejar"
          >
            <Minus size={20} />
          </button>
          <div className="h-px w-8 mx-auto bg-outline-variant/20"></div>
          <button
            onClick={handleMyLocation}
            className="flex items-center justify-center w-12 h-12 rounded-lg hover:bg-surface-bright text-on-surface-variant transition-all"
            title="Mi ubicación"
          >
            <Locate size={20} />
          </button>
        </div>
      </div>

      {/* Floating UI: Map Legend (Right Side) */}
      {activeLayer === "PRECIPITATION" && (
        <div className="hidden md:block absolute top-6 right-8 z-10 glass p-6 rounded-2xl w-64 shadow-sm">
          <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold font-headline">
                Precipitación
              </span>
              <span className="text-[10px] text-on-surface-variant font-semibold tracking-widest uppercase">
                mm/h
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="h-2 w-full rounded-full bg-gradient-to-r from-blue-100 via-blue-500 to-indigo-900"></div>
              <div className="flex justify-between text-[10px] text-on-surface-variant font-medium">
                <span>Ligera</span>
                <span>Moderada</span>
                <span>Intensa</span>
              </div>
            </div>

            <div className="pt-4 border-t border-outline-variant/10 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-tertiary-fixed shadow-[0_0_8px_rgba(255,215,9,0.5)] flex items-center justify-center">
                  <Zap size={8} className="text-on-tertiary" />
                </div>
                <span className="text-xs text-on-surface">
                  Actividad eléctrica detectada
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-error-container flex items-center justify-center">
                  <AlertTriangle size={8} className="text-on-error" />
                </div>
                <span className="text-xs text-on-surface">
                  Alerta de clima severo
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active View Location Info (Top Center) */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10 glass px-6 py-3 rounded-full flex items-center gap-4 shadow-sm border border-white/40 max-w-[calc(100vw-8rem)]">
        <MapPin size={16} className="text-primary fill-current shrink-0" />
        <span className="font-headline font-bold text-on-surface tracking-tight truncate">
          {locationName}
        </span>
        {!isLoading && weather && (
          <>
            <div className="w-px h-4 bg-outline-variant/30"></div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-on-surface">
                {formatTemp(Math.round(weather.temperature))}°{unit}
              </span>
              <span className="text-base">{weather.emoji}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
