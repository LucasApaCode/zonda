import { NextRequest, NextResponse } from "next/server";
import { WeatherService } from "@/lib/services/weatherService";
import type { CitySearchResult } from "@/lib/types/weather.types";

/**
 * GET /api/search
 * Busca ciudades por nombre usando la API de Geocoding de OpenWeatherMap
 *
 * Query params:
 *  - q: Término de búsqueda (requerido, mínimo 2 caracteres)
 *  - limit: Número máximo de resultados (opcional, default: 5)
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get("q");
    const limit = parseInt(searchParams.get("limit") || "5", 10);

    if (!query || query.trim().length < 2) {
      return NextResponse.json(
        { error: "Query must be at least 2 characters" },
        { status: 400 },
      );
    }

    WeatherService.validateAPIKey();

    const results = await WeatherService.searchCities(query, limit);

    const cities: CitySearchResult[] = results.map((city) => ({
      name: city.name,
      country: city.country,
      state: city.state,
      lat: city.lat,
      lon: city.lon,
      displayName: city.state
        ? `${city.name}, ${city.state}, ${city.country}`
        : `${city.name}, ${city.country}`,
    }));

    return NextResponse.json(cities);
  } catch (error) {
    console.error("[API] Search error:", error);

    return NextResponse.json(
      {
        error: "Failed to search cities",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
