import type {
  WeatherAlert,
  CurrentWeather,
  AirQuality,
  UVIndexData,
} from "@/lib/types/weather.types";

/**
 * Umbrales para generar alertas derivadas
 */
const ALERT_THRESHOLDS = {
  wind: {
    high: 40, // mph - Ráfagas peligrosas
    medium: 25, // mph - Vientos fuertes
  },
  aqi: {
    high: 150, // Unhealthy
    medium: 100, // Unhealthy for Sensitive Groups
  },
  uv: {
    high: 8, // Muy alto/extremo
    medium: 6, // Alto
  },
  visibility: {
    low: 0.8, // km - Niebla densa
    medium: 3, // km - Visibilidad reducida
  },
  humidity: {
    high: 80, // % - Muy húmedo
    low: 20, // % - Muy seco
  },
  pressure: {
    falling: -2, // hPa/3h - Presión cayendo rápidamente (simulado)
  },
} as const;

/**
 * Genera alertas meteorológicas basadas en condiciones actuales
 *
 * @param weather - Datos de clima actual
 * @param aqi - Datos de calidad del aire
 * @param uv - Datos de UV Index
 * @returns Array de alertas ordenadas por severidad
 */
export function generateAlerts(
  weather: CurrentWeather | null,
  aqi: AirQuality | null,
  uv: UVIndexData | null,
): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];

  if (!weather) return alerts;

  if (weather.windSpeed >= ALERT_THRESHOLDS.wind.high) {
    alerts.push({
      id: "wind-advisory",
      severity: "high",
      title: "Alerta de Vientos Fuertes",
      description: `Se esperan vientos sostenidos de ${Math.round(weather.windSpeed)} km/h con posibles ráfagas más fuertes. Se recomienda asegurar objetos sueltos en exteriores. Podrían caer ramas de árboles y ocurrir algunos cortes de energía. Tenga precaución extra al conducir, especialmente en vehículos altos.`,
      icon: "air",
      expiresIn: "4h 12m",
      metrics: [
        {
          label: "Ráfagas",
          value: `${Math.round(weather.windSpeed)} km/h`,
          icon: "speed",
        },
        {
          label: "Visibilidad",
          value:
            weather.visibility < ALERT_THRESHOLDS.visibility.medium
              ? "Baja"
              : "Normal",
          icon: "visibility",
        },
      ],
      timestamp: Date.now(),
    });
  } else if (weather.windSpeed >= ALERT_THRESHOLDS.wind.medium) {
    alerts.push({
      id: "wind-notice",
      severity: "medium",
      title: "Aviso de Vientos Moderados",
      description: `Vientos sostenidos de ${Math.round(weather.windSpeed)} km/h. Puede haber dificultad para controlar vehículos altos. Se recomienda precaución al conducir y asegurar objetos livianos en exteriores.`,
      icon: "air",
      metrics: [
        {
          label: "Velocidad",
          value: `${Math.round(weather.windSpeed)} km/h`,
          icon: "speed",
        },
      ],
      timestamp: Date.now(),
    });
  }

  if (aqi && aqi.value >= ALERT_THRESHOLDS.aqi.high) {
    alerts.push({
      id: "air-quality-alert",
      severity: "high",
      title: "Alerta de Calidad del Aire",
      description: `La calidad del aire es ${aqi.status.toLowerCase()}. Todos deberían evitar actividades prolongadas al aire libre. Las personas sensibles deben permanecer en interiores y mantener niveles de actividad bajos.`,
      icon: "warning",
      metrics: [
        {
          label: "AQI",
          value: String(aqi.value),
          icon: "air",
        },
        {
          label: "Contaminante",
          value: aqi.pollutant,
          icon: "monitoring",
        },
      ],
      timestamp: Date.now(),
    });
  } else if (aqi && aqi.value >= ALERT_THRESHOLDS.aqi.medium) {
    alerts.push({
      id: "air-quality-notice",
      severity: "medium",
      title: "Aviso de Calidad del Aire Moderada",
      description: `La calidad del aire es moderada. Las personas inusualmente sensibles deberían considerar reducir actividades prolongadas o intensas al aire libre.`,
      icon: "air",
      metrics: [
        {
          label: "AQI",
          value: String(aqi.value),
          icon: "air",
        },
      ],
      timestamp: Date.now(),
    });
  }

  if (uv && uv.value >= ALERT_THRESHOLDS.uv.high) {
    alerts.push({
      id: "uv-alert",
      severity: "high",
      title: "Advertencia de Radiación UV Extrema",
      description: `Índice UV ${uv.level.toLowerCase()}: ${uv.value}. Evite la exposición solar entre 10 AM y 4 PM. Use protector solar SPF 50+, ropa protectora, sombrero de ala ancha y gafas de sol. Busque sombra siempre que sea posible.`,
      icon: "wb_sunny",
      metrics: [
        {
          label: "UV Index",
          value: `${uv.value} / ${uv.maxValue}`,
          icon: "light_mode",
        },
        {
          label: "Nivel",
          value: uv.level,
          icon: "wb_sunny",
        },
      ],
      timestamp: Date.now(),
    });
  } else if (uv && uv.value >= ALERT_THRESHOLDS.uv.medium) {
    alerts.push({
      id: "uv-notice",
      severity: "medium",
      title: "Aviso de Radiación UV Alta",
      description: `Índice UV alto: ${uv.value}. Use protector solar SPF 30+. Busque sombra durante las horas del mediodía. Use sombrero y gafas de sol si va a estar al aire libre por tiempo prolongado.`,
      icon: "wb_sunny",
      metrics: [
        {
          label: "UV Index",
          value: `${uv.value} / ${uv.maxValue}`,
          icon: "light_mode",
        },
      ],
      timestamp: Date.now(),
    });
  }

  if (weather.visibility <= ALERT_THRESHOLDS.visibility.low) {
    alerts.push({
      id: "fog-alert",
      severity: "medium",
      title: "Alerta de Niebla Densa",
      description: `Visibilidad reducida a ${(weather.visibility / 1000).toFixed(1)} km. Conduzca con precaución, use luces bajas y mantenga distancia de seguridad. Los tiempos de viaje pueden aumentar significativamente.`,
      icon: "foggy",
      metrics: [
        {
          label: "Visibilidad",
          value: `${(weather.visibility / 1000).toFixed(1)} km`,
          icon: "visibility",
        },
      ],
      timestamp: Date.now(),
    });
  }

  if (weather.humidity >= ALERT_THRESHOLDS.humidity.high) {
    alerts.push({
      id: "humidity-high",
      severity: "low",
      title: "Alta Humedad",
      description: `Humedad relativa de ${weather.humidity}%. Puede sentirse incómodo y la temperatura puede sentirse más alta de lo que indica el termómetro. Manténgase hidratado y busque ambientes frescos si es necesario.`,
      icon: "humidity_percentage",
      metrics: [
        {
          label: "Humedad",
          value: `${weather.humidity}%`,
          icon: "humidity_percentage",
        },
      ],
      timestamp: Date.now(),
    });
  }

  const severityOrder = { high: 0, medium: 1, low: 2 };
  alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return alerts;
}

/**
 * Obtiene la primera alerta de severidad alta (si existe)
 */
export function getHighPriorityAlert(
  alerts: WeatherAlert[],
): WeatherAlert | null {
  return alerts.find((alert) => alert.severity === "high") || null;
}

/**
 * Cuenta alertas por nivel de severidad
 */
export function countAlertsBySeverity(alerts: WeatherAlert[]) {
  return {
    high: alerts.filter((a) => a.severity === "high").length,
    medium: alerts.filter((a) => a.severity === "medium").length,
    low: alerts.filter((a) => a.severity === "low").length,
    total: alerts.length,
  };
}
