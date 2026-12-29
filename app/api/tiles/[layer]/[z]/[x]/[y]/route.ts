import { NextResponse } from "next/server";
import { OPENWEATHER_CONFIG } from "@/lib/constants/weather.constants";
import { MAP_CONFIG } from "@/lib/constants/map.constants";

const ALLOWED_LAYERS = new Set<string>(
  Object.values(MAP_CONFIG.WEATHER_TILES.LAYERS),
);

const TILES_BASE_URL = "https://tile.openweathermap.org/map";
const TILE_CACHE_CONTROL = "public, max-age=600, stale-while-revalidate=3600";
const UPSTREAM_TIMEOUT_MS = 5000;

/**
 * GET /api/tiles/[layer]/[z]/[x]/[y]
 * Proxy de tiles de OpenWeatherMap para no exponer la API key en el cliente.
 */
export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ layer: string; z: string; x: string; y: string }>;
  },
) {
  const { layer, z, x, y } = await params;

  if (!ALLOWED_LAYERS.has(layer)) {
    return NextResponse.json(
      { error: "Invalid tile layer" },
      { status: 400 },
    );
  }

  if (!/^\d+$/.test(z) || !/^\d+$/.test(x) || !/^\d+$/.test(y)) {
    return NextResponse.json(
      { error: "Invalid tile coordinates" },
      { status: 400 },
    );
  }

  const zNum = Number(z);
  const xNum = Number(x);
  const yNum = Number(y);
  const maxTileIndex = 2 ** zNum;

  if (
    !Number.isSafeInteger(zNum) ||
    zNum < 0 ||
    zNum > 30 ||
    !Number.isSafeInteger(xNum) ||
    xNum < 0 ||
    xNum >= maxTileIndex ||
    !Number.isSafeInteger(yNum) ||
    yNum < 0 ||
    yNum >= maxTileIndex
  ) {
    return NextResponse.json(
      { error: "Invalid tile coordinates" },
      { status: 400 },
    );
  }

  if (!OPENWEATHER_CONFIG.API_KEY) {
    console.error("[API /tiles] OpenWeatherMap API key is not configured");
    return NextResponse.json(
      { error: "Tile service unavailable" },
      { status: 502 },
    );
  }

  try {
    const upstreamUrl = `${TILES_BASE_URL}/${layer}/${zNum}/${xNum}/${yNum}.png?appid=${encodeURIComponent(OPENWEATHER_CONFIG.API_KEY)}`;
    const upstream = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (upstream.status === 404) {
      return new Response(null, { status: 404 });
    }

    if (!upstream.ok) {
      console.error("[API /tiles] Upstream error status:", upstream.status);
      return new Response(null, { status: 502 });
    }

    const body = await upstream.arrayBuffer();
    const contentType = upstream.headers.get("content-type") || "image/png";

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": TILE_CACHE_CONTROL,
      },
    });
  } catch (error) {
    console.error(
      "[API /tiles] Upstream fetch failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return new Response(null, { status: 502 });
  }
}
