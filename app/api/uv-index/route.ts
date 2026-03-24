import { NextRequest, NextResponse } from "next/server";
import { OPENWEATHER_CONFIG } from "@/lib/constants/weather.constants";
import { weatherCache } from "@/lib/utils/cache";
import { WeatherService } from "@/lib/services/weatherService";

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
    const lat = searchParams.get("lat");
    const lon = searchParams.get("lon");

    if (!lat || !lon) {
      return NextResponse.json(
        { error: "Parámetros lat y lon son requeridos" },
        { status: 400 },
      );
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);

    if (isNaN(latitude) || isNaN(longitude)) {
      return NextResponse.json(
        { error: "Los parámetros lat y lon deben ser números válidos" },
        { status: 400 },
      );
    }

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

    const cacheKey = `uv-index:${lat},${lon}`;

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
 * Calcula UV Index aproximado basándose en varios factores
 *
 * Fórmula simplificada que considera:
 * - Ángulo de elevación solar (hora del día)
 * - Latitud (intensidad base)
 * - Cobertura de nubes (atenuación)
 * - Época del año (estacionalidad)
 */
function calculateApproximateUV(
  latitude: number,
  currentTime: number,
  sunrise: number,
  sunset: number,
  cloudCoverage: number,
): number {
  if (currentTime < sunrise || currentTime > sunset) {
    return 0;
  }

  const dayLength = sunset - sunrise;
  const timeSinceSunrise = currentTime - sunrise;
  const solarPosition = timeSinceSunrise / dayLength;

  const solarAngle = Math.sin(solarPosition * Math.PI);

  const latitudeFactor = 1 - Math.abs(latitude) / 90;
  const baseUV = 8 + latitudeFactor * 3;

  const currentMonth = new Date(currentTime * 1000).getMonth();
  const isSouthernHemisphere = latitude < 0;

  let seasonalFactor = 1;
  if (isSouthernHemisphere) {
    seasonalFactor = [10, 11, 0, 1].includes(currentMonth)
      ? 1.2
      : [5, 6, 7].includes(currentMonth)
        ? 0.7
        : 1;
  } else {
    seasonalFactor = [4, 5, 6, 7].includes(currentMonth)
      ? 1.2
      : [11, 0, 1].includes(currentMonth)
        ? 0.7
        : 1;
  }

  const cloudFactor = 1 - (cloudCoverage / 100) * 0.7;

  const uvIndex = baseUV * solarAngle * seasonalFactor * cloudFactor;

  return Math.min(Math.max(Math.round(uvIndex * 10) / 10, 0), 11);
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
