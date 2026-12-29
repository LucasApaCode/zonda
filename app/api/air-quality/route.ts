import { NextRequest, NextResponse } from "next/server";
import { handleWeatherError } from "@/lib/services/weatherService";
import { OpenMeteoService } from "@/lib/services/openMeteoService";
import { mapAirQuality } from "@/lib/utils/openMeteoMapper";
import { weatherCache, generateCacheKey } from "@/lib/utils/cache";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";

/**
 * GET /api/air-quality
 * Obtiene la calidad del aire actual
 *
 * Proveedor: Open-Meteo (no requiere API key)
 *
 * Query params:
 *  - lat: Latitud (opcional, default: Buenos Aires)
 *  - lon: Longitud (opcional, default: Buenos Aires)
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const latParam = searchParams.get("lat");
    const lonParam = searchParams.get("lon");
    const lat =
      latParam === null ||
      latParam.trim() === "" ||
      !Number.isFinite(Number(latParam))
        ? DEFAULT_LOCATION.lat
        : Number(latParam);
    const lon =
      lonParam === null ||
      lonParam.trim() === "" ||
      !Number.isFinite(Number(lonParam))
        ? DEFAULT_LOCATION.lon
        : Number(lonParam);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return NextResponse.json(
        { error: "Invalid coordinates" },
        { status: 400 },
      );
    }

    const cacheKey = generateCacheKey("air-quality", lat, lon);

    const cached = weatherCache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          "X-Cache": "HIT",
        },
      });
    }

    const rawData = await OpenMeteoService.airQuality({ lat, lon });

    const airQualityData = mapAirQuality(rawData);

    weatherCache.set(cacheKey, airQualityData);

    return NextResponse.json(airQualityData, {
      headers: {
        "X-Cache": "MISS",
      },
    });
  } catch (error) {
    console.error("[API /air-quality] Error:", error);

    const errorInfo = handleWeatherError(error);

    return NextResponse.json(
      {
        error: errorInfo.userMessage,
        code: errorInfo.code,
        details:
          process.env.NODE_ENV === "development"
            ? errorInfo.message
            : undefined,
      },
      { status: typeof errorInfo.code === "number" ? errorInfo.code : 500 },
    );
  }
}
