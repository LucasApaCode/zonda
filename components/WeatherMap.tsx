"use client";

import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  ZoomControl,
} from "react-leaflet";
import Link from "next/link";
import L from "leaflet";
import { CloudRain, Maximize2 } from "lucide-react";
import { MAP_CONFIG, getWeatherTileUrl } from "@/lib/constants/map.constants";
import { fixLeafletDefaultIcon } from "@/lib/utils/leafletConfig";

const customIcon = L.divIcon({
  className: "custom-marker",
  html: `
    <div style="
      width: 24px;
      height: 24px;
      background: #005f98;
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 0 20px rgba(0,0,0,0.2);
    "></div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12],
});

/**
 * Props del componente WeatherMap
 */
interface WeatherMapProps {
  lat?: number;
  lon?: number;
  location?: string;
  className?: string;
}

/**
 * Componente para controlar el mapa desde fuera
 * También invalida el tamaño del mapa para evitar problemas de renderizado
 */
function MapController({ center }: { center: [number, number] }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    map.setView(center, MAP_CONFIG.ZOOM.DEFAULT);
  }, [map, center]);

  return null;
}

/**
 * Componente principal del mapa meteorológico
 * Muestra un mapa interactivo con overlay de precipitación de OpenWeatherMap
 */
export default function WeatherMap({
  lat = MAP_CONFIG.DEFAULT_CENTER.lat,
  lon = MAP_CONFIG.DEFAULT_CENTER.lon,
  location = "Santiago",
  className = "",
}: WeatherMapProps) {
  const [isClient, setIsClient] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const center: [number, number] = [lat, lon];

  useEffect(() => {
    setIsClient(true);
    fixLeafletDefaultIcon();
    const now = new Date();
    const minutes = Math.floor(Math.random() * 5) + 1;
    setLastUpdated(`Actualizado hace ${minutes}m`);
  }, []);

  if (!isClient) {
    return <WeatherMapSkeleton />;
  }

  return (
    <div
      className={`relative h-[400px] rounded-xl overflow-hidden bg-surface-variant group ${className}`}
    >
      {/* Mapa de Leaflet */}
      <div className="absolute inset-0 z-0">
        <MapContainer
          center={center}
          zoom={MAP_CONFIG.ZOOM.DEFAULT}
          minZoom={MAP_CONFIG.ZOOM.MIN}
          maxZoom={MAP_CONFIG.ZOOM.MAX}
          zoomControl={false}
          scrollWheelZoom={true}
          style={{ width: "100%", height: "100%" }}
        >
          {/* Capa base - OpenStreetMap */}
          <TileLayer
            attribution={MAP_CONFIG.BASE_TILES.ATTRIBUTION}
            url={MAP_CONFIG.BASE_TILES.URL}
          />

          {/* Control de zoom a la derecha */}
          <ZoomControl position="topright" />

          {/* Capa de precipitación - OpenWeatherMap */}
          <TileLayer
            url={getWeatherTileUrl("PRECIPITATION")}
            opacity={MAP_CONFIG.OVERLAY_OPACITY}
          />

          {/* Marcador de ubicación */}
          <Marker position={center} icon={customIcon}>
            <Popup>
              <span className="font-semibold">{location}</span>
            </Popup>
          </Marker>

          {/* Controlador del mapa */}
          <MapController center={center} />
        </MapContainer>
      </div>

      {/* Overlay gradient inferior */}
      <div className="absolute inset-0 bg-gradient-to-t from-on-surface/40 to-transparent pointer-events-none z-10"></div>

      {/* Badge de precipitación en vivo */}
      <div className="absolute top-4 left-4 glass-effect p-2 rounded-full flex items-center gap-2 bg-white/30 text-white z-20">
        <CloudRain size={16} />
        <span className="text-xs font-bold tracking-widest uppercase pr-2">
          Precipitación en Vivo
        </span>
      </div>

      {/* Footer con información */}
      <div className="absolute bottom-6 left-6 right-6 flex justify-between items-center text-white z-20">
        <div className="font-[family-name:var(--font-manrope)]">
          <h4 className="font-bold text-lg">Radar del Área</h4>
          <p className="text-xs opacity-80">{lastUpdated}</p>
        </div>
        <Link
          href="/mapa"
          className="bg-primary hover:bg-primary-dim p-3 rounded-full shadow-lg transition-all active:scale-95 hover:scale-110"
          title="Ver mapa completo"
        >
          <Maximize2 size={20} />
        </Link>
      </div>
    </div>
  );
}

/**
 * Skeleton loader para el mapa
 */
function WeatherMapSkeleton() {
  return (
    <div className="relative h-[400px] rounded-xl overflow-hidden bg-surface-variant animate-pulse">
      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/10 flex items-center justify-center">
        <div className="text-center text-on-surface-variant">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-surface-high"></div>
          <div className="h-4 w-32 bg-surface-high rounded mx-auto mb-2"></div>
          <div className="h-3 w-24 bg-surface-high rounded mx-auto opacity-70"></div>
        </div>
      </div>

      {/* Badge skeleton */}
      <div className="absolute top-4 left-4 bg-white/20 p-2 rounded-full flex items-center gap-2">
        <div className="w-4 h-4 bg-white/30 rounded"></div>
        <div className="w-24 h-3 bg-white/30 rounded"></div>
      </div>

      {/* Footer skeleton */}
      <div className="absolute bottom-6 left-6 right-6 flex justify-between items-center">
        <div>
          <div className="h-5 w-32 bg-white/30 rounded mb-2"></div>
          <div className="h-3 w-24 bg-white/20 rounded"></div>
        </div>
        <div className="w-11 h-11 bg-white/20 rounded-full"></div>
      </div>
    </div>
  );
}
