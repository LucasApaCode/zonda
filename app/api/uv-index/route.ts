import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import { weatherCache } from "@/lib/utils/cache";
import { OpenMeteoService } from "@/lib/services/openMeteoService";
import { mapUVIndex } from "@/lib/utils/openMeteoMapper";

/**
 * API Route: UV Index
 * GET /api/uv-index?lat={lat}&lon={lon}
 *
 * Obtiene el UV Index de la hora actual desde Open-Meteo
 * (no requiere API key).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const latParam = searchParams.get("lat");
    const lonParam = searchParams.get("lon");
    const latitude =
      latParam === null ||
      latParam.trim() === "" ||
      !Number.isFinite(Number(latParam))
        ? DEFAULT_LOCATION.lat
        : Number(latParam);
    const longitude =
      lonParam === null ||
      lonParam.trim() === "" ||
      !Number.isFinite(Number(lonParam))
        ? DEFAULT_LOCATION.lon
        : Number(lonParam);

    if (
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { error: "Coordenadas fuera de rango válido" },
        { status: 400 },
      );
    }

    const cacheKey = `uv-index:${latitude},${longitude}`;

    const cached = weatherCache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    const forecastData = await OpenMeteoService.forecast({
      lat: latitude,
      lon: longitude,
    });

    const uvData = mapUVIndex(forecastData);

    weatherCache.set(cacheKey, uvData);

    return NextResponse.json(uvData);
  } catch (error) {
    console.error("[UV Index API] Error:", error);
    return NextResponse.json(
      {
        error: "Error interno del servidor",
        details: error instanceof Error ? error.message : "Error desconocido",
      },
      { status: 500 },
    );
  }
}
