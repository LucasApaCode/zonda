import { NextRequest, NextResponse } from "next/server";
import type { CurrentWeather } from "@/lib/types/weather.types";
import { handleWeatherError } from "@/lib/services/weatherService";
import { OpenMeteoService } from "@/lib/services/openMeteoService";
import {
  applyLocationMeta,
  mapCurrentWeather,
} from "@/lib/utils/openMeteoMapper";
import { weatherCache, generateCacheKey } from "@/lib/utils/cache";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";

/**
 * GET /api/weather
 * Obtiene el clima actual para una ubicación
 *
 * Proveedor: Open-Meteo (no requiere API key)
 *
 * Query params:
 *  - lat: Latitud (opcional, default: Buenos Aires)
 *  - lon: Longitud (opcional, default: Buenos Aires)
 *  - name: Nombre de la ubicación (opcional)
 *  - country: País de la ubicación (opcional)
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
    const name = searchParams.get("name")?.trim();
    const country = searchParams.get("country")?.trim();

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

    const cacheKey = generateCacheKey("weather", lat, lon);

    const cached = weatherCache.get<CurrentWeather>(cacheKey);
    if (cached) {
      return NextResponse.json(applyLocationMeta(cached, name, country), {
        headers: {
          "X-Cache": "HIT",
        },
      });
    }

    const rawData = await OpenMeteoService.forecast({ lat, lon });

    const baseWeatherData = mapCurrentWeather(rawData);

    weatherCache.set(cacheKey, baseWeatherData);

    return NextResponse.json(applyLocationMeta(baseWeatherData, name, country), {
      headers: {
        "X-Cache": "MISS",
      },
    });
  } catch (error) {
    console.error("[API /weather] Error:", error);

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
