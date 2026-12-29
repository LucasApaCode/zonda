import { CACHE_CONFIG } from "../constants/weather.constants";

/**
 * Entrada de caché genérica
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

/**
 * Sistema de caché simple en memoria
 * Usa un Map para almacenar datos con TTL configurable
 */
class SimpleCache {
  private cache: Map<string, CacheEntry<unknown>>;
  private ttl: number;

  constructor(ttlMinutes?: number) {
    this.cache = new Map();
    this.ttl = ttlMinutes ? ttlMinutes * 60 * 1000 : CACHE_CONFIG.TTL_MS;
  }

  /**
   * Almacenar datos en caché
   */
  set<T>(key: string, data: T): void {
    const now = Date.now();
    const entry: CacheEntry<T> = {
      data,
      timestamp: now,
      expiresAt: now + this.ttl,
    };
    this.cache.set(key, entry);

    if (process.env.NODE_ENV === "development") {
      console.log(`[Cache] SET: ${key} (expires in ${this.ttl / 1000}s)`);
    }
  }

  /**
   * Obtener datos de caché
   * Retorna null si no existe o si expiró
   */
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);

    if (!entry) {
      if (process.env.NODE_ENV === "development") {
        console.log(`[Cache] MISS: ${key} (not found)`);
      }
      return null;
    }

    const now = Date.now();

    if (now > entry.expiresAt) {
      this.cache.delete(key);
      if (process.env.NODE_ENV === "development") {
        console.log(`[Cache] MISS: ${key} (expired)`);
      }
      return null;
    }

    if (process.env.NODE_ENV === "development") {
      const remainingSeconds = Math.round((entry.expiresAt - now) / 1000);
      console.log(`[Cache] HIT: ${key} (${remainingSeconds}s remaining)`);
    }

    return entry.data as T;
  }

  /**
   * Verificar si una clave existe y no ha expirado
   */
  has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Eliminar una entrada específica
   */
  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    if (process.env.NODE_ENV === "development" && deleted) {
      console.log(`[Cache] DELETE: ${key}`);
    }
    return deleted;
  }

  /**
   * Limpiar todas las entradas expiradas
   */
  cleanExpired(): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    if (process.env.NODE_ENV === "development" && cleaned > 0) {
      console.log(`[Cache] CLEANED: ${cleaned} expired entries`);
    }

    return cleaned;
  }

  /**
   * Limpiar todo el caché
   */
  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    if (process.env.NODE_ENV === "development") {
      console.log(`[Cache] CLEAR: Removed ${size} entries`);
    }
  }

  /**
   * Obtener estadísticas del caché
   */
  getStats() {
    const now = Date.now();
    let active = 0;
    let expired = 0;

    for (const entry of this.cache.values()) {
      if (now > entry.expiresAt) {
        expired++;
      } else {
        active++;
      }
    }

    return {
      total: this.cache.size,
      active,
      expired,
      ttlMinutes: this.ttl / (60 * 1000),
    };
  }
}

/**
 * Instancia global del caché
 * Se usa en servidor (API Routes)
 */
export const weatherCache = new SimpleCache();

/**
 * Limpiar entradas expiradas cada 10 minutos
 */
if (typeof window === "undefined") {
  setInterval(
    () => {
      weatherCache.cleanExpired();
    },
    10 * 60 * 1000,
  );
}

/**
 * Generar clave de caché consistente
 */
export function generateCacheKey(
  endpoint: string,
  lat: number,
  lon: number,
  params?: Record<string, unknown>,
): string {
  const roundedLat = lat.toFixed(4);
  const roundedLon = lon.toFixed(4);
  let paramsStr = "";
  if (params) {
    const sortedParams: Record<string, unknown> = {};
    for (const key of Object.keys(params).sort()) {
      sortedParams[key] = params[key];
    }
    paramsStr = JSON.stringify(sortedParams);
  }
  return `${endpoint}:${roundedLat},${roundedLon}:${paramsStr}`;
}
