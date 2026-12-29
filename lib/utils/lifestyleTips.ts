import type {
  LifestyleTip,
  CurrentWeather,
  AirQuality,
  UVIndexData,
} from "@/lib/types/weather.types";

/**
 * Genera tips de salud y estilo de vida basados en condiciones actuales
 *
 * @param weather - Datos de clima actual
 * @param aqi - Datos de calidad del aire
 * @param uv - Datos de UV Index
 * @param formatTemp - Convierte grados Celsius a la unidad activa
 * @param unit - Unidad de temperatura activa (C o F)
 * @returns Array de 4 tips más relevantes, ordenados por prioridad
 */
export function generateLifestyleTips(
  weather: CurrentWeather | null,
  aqi: AirQuality | null,
  uv: UVIndexData | null,
  formatTemp: (celsius: number) => number = (celsius) => celsius,
  unit: "C" | "F" = "C",
): LifestyleTip[] {
  const tips: LifestyleTip[] = [];

  if (!weather) {
    return getDefaultTips();
  }

  const formatTemperature = (celsius: number) =>
    `${Math.round(formatTemp(celsius))}°${unit}`;

  if (uv) {
    if (uv.value >= 8) {
      tips.push({
        id: "sun-protection-extreme",
        category: "sun",
        icon: "light_mode",
        title: "Protección Solar Máxima",
        description:
          "Niveles UV extremos. Evita la exposición entre 10 AM y 4 PM. Usa SPF 50+, ropa protectora y busca sombra constantemente.",
        priority: 100,
        color: "bg-tertiary-container/20",
      });
    } else if (uv.value >= 6) {
      tips.push({
        id: "sun-protection-high",
        category: "sun",
        icon: "light_mode",
        title: "Protección Solar",
        description:
          "Niveles UV altos. Aplica SPF 30+ si vas a estar al aire libre por más de 45 minutos. Usa gafas de sol y sombrero.",
        priority: 80,
        color: "bg-tertiary-container/20",
      });
    } else if (uv.value >= 3) {
      tips.push({
        id: "sun-protection-moderate",
        category: "sun",
        icon: "wb_sunny",
        title: "Protección Moderada",
        description:
          "UV moderado. Considera usar protector solar para actividades prolongadas al aire libre.",
        priority: 40,
        color: "bg-tertiary-container/20",
      });
    }
  }

  if (aqi) {
    if (aqi.value >= 150) {
      tips.push({
        id: "air-quality-poor",
        category: "air",
        icon: "psychology",
        title: "Salud Respiratoria",
        description: `${aqi.pollutant} elevado. Personas sensibles deben evitar ejercicio intenso al aire libre. Cierra ventanas y usa purificadores de aire.`,
        priority: 95,
        color: "bg-secondary-container/20",
      });
    } else if (aqi.value >= 100) {
      tips.push({
        id: "air-quality-moderate",
        category: "air",
        icon: "psychology",
        title: "Salud Respiratoria",
        description:
          "Niveles moderados de contaminación. Individuos inusualmente sensibles deberían considerar reducir ejercicio intenso prolongado.",
        priority: 70,
        color: "bg-secondary-container/20",
      });
    } else if (aqi.value <= 50) {
      tips.push({
        id: "air-quality-excellent",
        category: "air",
        icon: "air",
        title: "Aire Limpio",
        description:
          "Calidad del aire excelente. Condiciones ideales para actividades al aire libre y ejercicio.",
        priority: 30,
        color: "bg-secondary-container/20",
      });
    }
  }

  if (
    weather.temperature >= 10 &&
    weather.temperature <= 25 &&
    weather.windSpeed < 20 &&
    !isRainy(weather.conditionCode)
  ) {
    tips.push({
      id: "outdoor-running",
      category: "temperature",
      icon: "directions_run",
      title: "Actividades al Aire Libre",
      description: `Condiciones excelentes. Temperatura de ${formatTemperature(weather.temperature)} y viento bajo hacen un día perfecto para ejercicio al aire libre.`,
      priority: 85,
      color: "bg-primary-container/20",
    });
  } else if (weather.temperature > 30) {
    tips.push({
      id: "heat-caution",
      category: "temperature",
      icon: "thermostat",
      title: "Precaución por Calor",
      description: `Temperatura de ${formatTemperature(weather.temperature)}. Mantente hidratado, evita ejercicio intenso en horas pico y busca ambientes frescos.`,
      priority: 90,
      color: "bg-error-container/10",
    });
  } else if (weather.temperature < 5) {
    tips.push({
      id: "cold-caution",
      category: "temperature",
      icon: "ac_unit",
      title: "Protección contra Frío",
      description: `Temperatura de ${formatTemperature(weather.temperature)}. Usa capas de ropa, protege extremidades y limita tiempo al exterior.`,
      priority: 85,
      color: "bg-primary-container/20",
    });
  }

  if (weather.humidity < 30 || weather.temperature > 28) {
    tips.push({
      id: "hydration",
      category: "hydration",
      icon: "local_drink",
      title: "Hidratación",
      description:
        weather.humidity < 30
          ? `Humedad baja (${weather.humidity}%). Bebe agua regularmente y considera usar humidificador en interiores.`
          : "Temperaturas altas. Aumenta la ingesta de líquidos, especialmente si realizas actividad física.",
      priority: 75,
      color: "bg-secondary-container/20",
    });
  }

  if (weather.windSpeed >= 40) {
    tips.push({
      id: "wind-safety",
      category: "wind",
      icon: "commute",
      title: "Seguridad al Conducir",
      description: `Vientos fuertes de ${Math.round(weather.windSpeed)} km/h. Precaución al conducir, especialmente en puentes y vehículos altos. Asegura objetos sueltos.`,
      priority: 95,
      color: "bg-error-container/10",
    });
  } else if (weather.windSpeed >= 25) {
    tips.push({
      id: "wind-caution",
      category: "wind",
      icon: "air",
      title: "Precaución por Viento",
      description: `Vientos moderados de ${Math.round(weather.windSpeed)} km/h. Ten cuidado con paraguas y objetos livianos. Manejo vehicular requiere atención.`,
      priority: 60,
      color: "bg-primary-container/20",
    });
  }

  if (weather.visibility <= 0.8) {
    tips.push({
      id: "visibility-low",
      category: "visibility",
      icon: "foggy",
      title: "Visibilidad Reducida",
      description: `Niebla densa limita visibilidad a ${weather.visibility} km. Usa luces bajas, reduce velocidad y mantén distancia segura.`,
      priority: 90,
      color: "bg-error-container/10",
    });
  }

  if (weather.humidity >= 70 && weather.temperature >= 25) {
    tips.push({
      id: "comfort-humid",
      category: "temperature",
      icon: "humidity_percentage",
      title: "Confort Interior",
      description: `Humedad ${weather.humidity}% y temperatura ${formatTemperature(weather.temperature)} pueden ser incómodas. Usa ventilación y ropa ligera.`,
      priority: 50,
      color: "bg-primary-container/20",
    });
  }

  if (isRainy(weather.conditionCode)) {
    tips.push({
      id: "rain-prep",
      category: "visibility",
      icon: "umbrella",
      title: "Preparación para Lluvia",
      description:
        "Lleva paraguas o impermeable. Calzado antideslizante recomendado. Permite tiempo extra para viajes.",
      priority: 70,
      color: "bg-secondary-container/20",
    });
  }

  tips.sort((a, b) => b.priority - a.priority);
  return tips.slice(0, 4);
}

/**
 * Tips por defecto cuando no hay datos disponibles
 */
function getDefaultTips(): LifestyleTip[] {
  return [
    {
      id: "stay-informed",
      category: "air",
      icon: "info",
      title: "Mantente Informado",
      description:
        "Revisa las condiciones meteorológicas antes de planificar actividades al aire libre.",
      priority: 50,
      color: "bg-primary-container/20",
    },
    {
      id: "hydration-general",
      category: "hydration",
      icon: "local_drink",
      title: "Hidratación",
      description:
        "Mantén una hidratación adecuada durante todo el día, independientemente del clima.",
      priority: 40,
      color: "bg-secondary-container/20",
    },
    {
      id: "sun-protection-general",
      category: "sun",
      icon: "wb_sunny",
      title: "Protección Solar",
      description: "Usa protector solar diariamente, incluso en días nublados.",
      priority: 30,
      color: "bg-tertiary-container/20",
    },
    {
      id: "exercise-general",
      category: "temperature",
      icon: "directions_run",
      title: "Actividad Física",
      description:
        "Realiza actividad física regular adaptada a las condiciones meteorológicas.",
      priority: 20,
      color: "bg-primary-container/20",
    },
  ];
}

/**
 * Determina si el código de condición indica lluvia
 */
function isRainy(code: number): boolean {
  // 2xx: Thunderstorm, 3xx: Drizzle, 5xx: Rain
  return code >= 200 && code < 600;
}

/**
 * Obtiene tips por categoría
 */
export function getTipsByCategory(
  tips: LifestyleTip[],
  category: LifestyleTip["category"],
): LifestyleTip[] {
  return tips.filter((tip) => tip.category === category);
}

/**
 * Obtiene el tip de mayor prioridad
 */
export function getTopPriorityTip(tips: LifestyleTip[]): LifestyleTip | null {
  return tips.length > 0 ? tips[0] : null;
}
