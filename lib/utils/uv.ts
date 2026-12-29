/**
 * Calcula UV Index aproximado basándose en varios factores
 *
 * Fórmula simplificada que considera:
 * - Ángulo de elevación solar (hora del día)
 * - Latitud (intensidad base)
 * - Cobertura de nubes (atenuación)
 * - Época del año (estacionalidad)
 */
export function calculateApproximateUV(
  latitude: number,
  currentTime: number,
  sunrise: number,
  sunset: number,
  cloudCoverage: number,
  timezoneOffsetSeconds: number,
): number {
  if (currentTime < sunrise || currentTime > sunset) {
    return 0;
  }

  const dayLength = sunset - sunrise;
  if (dayLength <= 0) {
    return 0;
  }

  const timeSinceSunrise = currentTime - sunrise;
  const solarPosition = timeSinceSunrise / dayLength;

  const solarAngle = Math.sin(solarPosition * Math.PI);

  const latitudeFactor = 1 - Math.abs(latitude) / 90;
  const baseUV = 8 + latitudeFactor * 3;

  // Compute the city's local month from the API timezone offset (seconds)
  // instead of the server timezone.
  const cityDate = new Date((currentTime + timezoneOffsetSeconds) * 1000);
  const currentMonth = cityDate.getUTCMonth();
  const isSouthernHemisphere = latitude < 0;

  let seasonalFactor = 1;
  if (isSouthernHemisphere) {
    seasonalFactor = [10, 11, 0, 1].includes(currentMonth)
      ? 1.2
      : [4, 5, 6, 7].includes(currentMonth)
        ? 0.7
        : 1;
  } else {
    seasonalFactor = [4, 5, 6, 7].includes(currentMonth)
      ? 1.2
      : [10, 11, 0, 1].includes(currentMonth)
        ? 0.7
        : 1;
  }

  const cloudFactor = 1 - (cloudCoverage / 100) * 0.7;

  const uvIndex = baseUV * solarAngle * seasonalFactor * cloudFactor;

  return Math.min(Math.max(Math.round(uvIndex * 10) / 10, 0), 11);
}
