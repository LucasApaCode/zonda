"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import type { Map as LeafletMap } from "leaflet";
import { getWeatherTileUrl } from "@/lib/constants/map.constants";
import { fixLeafletDefaultIcon } from "@/lib/utils/leafletConfig";

// Fix para los iconos de Leaflet: debe aplicarse antes de crear los marcadores.
// El componente se carga solo en el cliente (dynamic ssr:false); el helper
// ignora el render en servidor.
fixLeafletDefaultIcon();

// Importar dinámicamente para evitar SSR
const MapContainer = dynamic(
  () => import("react-leaflet").then((mod) => mod.MapContainer),
  { ssr: false },
);
const TileLayer = dynamic(
  () => import("react-leaflet").then((mod) => mod.TileLayer),
  { ssr: false },
);
const Marker = dynamic(
  () => import("react-leaflet").then((mod) => mod.Marker),
  { ssr: false },
);

interface LocalRadarProps {
  lat: number;
  lon: number;
  height?: string;
}

/**
 * Mapa pequeño de radar local para el sidebar
 * Solo muestra capa de precipitación sin controles interactivos
 */
export function LocalRadar({ lat, lon, height = "h-64" }: LocalRadarProps) {
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    if (mapRef.current && lat && lon) {
      mapRef.current.setView([lat, lon], 11);
    }
  }, [lat, lon]);

  return (
    <div
      className={`relative ${height} bg-slate-200 rounded-xl overflow-hidden`}
    >
      <MapContainer
        center={[lat, lon]}
        zoom={11}
        zoomControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        keyboard={false}
        attributionControl={false}
        style={{ height: "100%", width: "100%" }}
        ref={mapRef}
      >
        {/* Base map layer */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        {/* Precipitation layer */}
        <TileLayer url={getWeatherTileUrl("PRECIPITATION")} opacity={0.6} />

        {/* Location marker */}
        <Marker position={[lat, lon]} />
      </MapContainer>

      {/* Live indicator badge */}
      <div className="absolute top-4 left-4 z-[1000]">
        <div className="glass px-3 py-1.5 rounded-full flex items-center gap-2 shadow-lg">
          <div className="w-2 h-2 rounded-full bg-error animate-pulse"></div>
          <span className="text-[10px] font-bold uppercase tracking-tighter text-on-surface">
            Datos en Vivo
          </span>
        </div>
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-[1000]">
        <button
          className="w-10 h-10 glass rounded-full flex items-center justify-center shadow-lg hover:opacity-80 active:scale-95 transition-all"
          onClick={() => mapRef.current?.zoomIn()}
          title="Acercar"
        >
          <span className="material-symbols-outlined text-on-surface text-sm">
            add
          </span>
        </button>
        <button
          className="w-10 h-10 glass rounded-full flex items-center justify-center shadow-lg hover:opacity-80 active:scale-95 transition-all"
          onClick={() => mapRef.current?.zoomOut()}
          title="Alejar"
        >
          <span className="material-symbols-outlined text-on-surface text-sm">
            remove
          </span>
        </button>
      </div>
    </div>
  );
}
