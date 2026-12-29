import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zonda — Clima",
    short_name: "Zonda",
    description: "Zonda — observador fluido de datos meteorológicos",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f7f9",
    theme_color: "#005f98",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
