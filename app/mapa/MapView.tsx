"use client";

import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MAP_CONFIG,
  getWeatherTileUrl,
  type WeatherLayer,
} from "@/lib/constants/map.constants";
import { useEffect, useImperativeHandle, forwardRef, useState } from "react";
import { fixLeafletDefaultIcon } from "@/lib/utils/leafletConfig";

export interface MapViewHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  flyToLocation: (lat: number, lon: number) => void;
}

interface MapViewProps {
  center: [number, number];
  zoom: number;
  activeLayer: WeatherLayer;
}

/**
 * Componente para actualizar la vista del mapa cuando cambia el centro
 */
function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);

  return null;
}

/**
 * Componente que expone las funciones del mapa al componente padre
 */
function MapController({ onMapReady }: { onMapReady: (map: L.Map) => void }) {
  const map = useMap();

  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);

  return null;
}

/**
 * Componente de vista del mapa con Leaflet
 */
const MapView = forwardRef<MapViewHandle, MapViewProps>(
  ({ center, zoom, activeLayer }, ref) => {
    const weatherTileUrl = getWeatherTileUrl(activeLayer);
    let mapInstance: L.Map | null = null;

    useEffect(() => {
      fixLeafletDefaultIcon();
    }, []);

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        if (mapInstance) mapInstance.zoomIn();
      },
      zoomOut: () => {
        if (mapInstance) mapInstance.zoomOut();
      },
      flyToLocation: (lat: number, lon: number) => {
        if (mapInstance) mapInstance.flyTo([lat, lon], mapInstance.getZoom());
      },
    }));

    return (
      <MapContainer
        center={center}
        zoom={zoom}
        minZoom={MAP_CONFIG.ZOOM.MIN}
        maxZoom={MAP_CONFIG.ZOOM.MAX}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false}
        className="z-0"
      >
        {/* Mapa base */}
        <TileLayer
          attribution={MAP_CONFIG.BASE_TILES.ATTRIBUTION}
          url={MAP_CONFIG.BASE_TILES.URL}
        />

        {/* Capa meteorológica */}
        <TileLayer
          url={weatherTileUrl}
          opacity={MAP_CONFIG.OVERLAY_OPACITY}
          key={activeLayer}
        />

        {/* Marcador de ubicación */}
        <Marker position={center}>
          <Popup>{MAP_CONFIG.MARKER.POPUP_TEXT}</Popup>
        </Marker>

        {/* Actualizar centro cuando cambia */}
        <MapUpdater center={center} />

        {/* Controlador del mapa */}
        <MapController
          onMapReady={(map) => {
            mapInstance = map;
          }}
        />
      </MapContainer>
    );
  },
);

MapView.displayName = "MapView";

export default MapView;
