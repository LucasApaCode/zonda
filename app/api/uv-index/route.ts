import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_LOCATION } from "@/lib/constants/weather.constants";
import { weatherCache } from "@/lib/utils/cache";
import { WeatherService } from "@/lib/services/weatherService";
import { calculateApproximateUV } from "@/lib/utils/uv";

/**
 * API Route: UV Index
 * GET /api/uv-index?lat={lat}&lon={lon}
 *
 * Calcula el UV Index aproximado basándose en:
 * - Hora del día (ángulo solar)
 * - Cobertura de nubes
 * - Latitud y época del año
 *
 * NOTA: Este es un cálculo aproximado ya que OpenWeatherMap One Call API
 * requiere suscripción para datos de UV en tiempo real.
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

    const weatherData = await WeatherService.getCurrentWeather({
      lat: latitude,
      lon: longitude,
    });

    const uvValue = calculateApproximateUV(
      latitude,
      weatherData.dt,
      weatherData.sys.sunrise,
      weatherData.sys.sunset,
      weatherData.clouds.all,
      Number.isFinite(weatherData.timezone) ? weatherData.timezone : 0,
    );

    const uvData = {
      value: uvValue,
      level: getUVLevel(uvValue),
      maxValue: 11,
      recommendation: getUVRecommendation(uvValue),
      timestamp: weatherData.dt * 1000,
      isApproximation: true,
    };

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

/**
 * Determina el nivel del UV Index según el valor
 */
function getUVLevel(uv: number): string {
  if (uv < 3) return "Bajo";
  if (uv < 6) return "Moderado";
  if (uv < 8) return "Alto";
  if (uv < 11) return "Muy Alto";
  return "Extremo";
}

/**
 * Genera recomendación según el nivel de UV
 */
function getUVRecommendation(uv: number): string {
  if (uv < 3) {
    return "Puedes permanecer en el exterior de forma segura.";
  }
  if (uv < 6) {
    return "Riesgo moderado de daño por exposición solar sin protección.";
  }
  if (uv < 8) {
    return "Usa protector solar SPF 30+. Busca sombra durante las horas del mediodía.";
  }
  if (uv < 11) {
    return "Protección extra requerida. Usa SPF 50+, ropa protectora y evita el sol del mediodía.";
  }
  return "Riesgo extremo. Evita la exposición solar entre 10 AM y 4 PM. Protección máxima necesaria.";
}
