import L from "leaflet";

/**
 * Fix para los iconos de Leaflet en Next.js
 * Los marcadores por defecto de Leaflet buscan las imágenes en rutas incorrectas
 */
export function fixLeafletDefaultIcon() {
  if (typeof window === "undefined") return;

  Reflect.deleteProperty(L.Icon.Default.prototype, "_getIconUrl");

  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "/marker-icon-2x.png",
    iconUrl: "/marker-icon.png",
    shadowUrl: "/marker-shadow.png",
  });
}
