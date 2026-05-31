/**
 * ESTUDIOS MVP — Rate Limiter (In-Memory Sliding Window)
 *
 * Protege los endpoints de IA y subida de archivos contra abuso y ataques DoS.
 * Implementa una ventana deslizante basada en timestamps por clave de identificación
 * (IP o UID de usuario). No requiere Redis — funciona con instancias únicas de servidor.
 *
 * ⚠️ En producción multi-instancia (Vercel Edge/Lambda) se recomienda migrar a
 *    Upstash Redis con @upstash/ratelimit para persistencia cross-instance.
 */

interface WindowEntry {
  timestamps: number[];
}

const store = new Map<string, WindowEntry>();

export interface RateLimitConfig {
  /** Número máximo de solicitudes permitidas en la ventana. */
  maxRequests: number;
  /** Duración de la ventana en milisegundos. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInMs: number;
}

/**
 * Evalúa si una clave (IP o UID) tiene solicitudes disponibles en la ventana actual.
 *
 * @param key       - Identificador único del cliente (IP o UID de Firebase).
 * @param config    - Configuración de límites (maxRequests, windowMs).
 * @returns         - { allowed, remaining, resetInMs }
 */
export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const windowStart = now - config.windowMs;

  // Obtener o inicializar la entrada para esta clave
  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Limpiar timestamps fuera de la ventana actual (sliding window)
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= config.maxRequests) {
    // Calcular cuánto tiempo falta para que expire la solicitud más antigua
    const oldestTimestamp = entry.timestamps[0];
    const resetInMs = config.windowMs - (now - oldestTimestamp);
    return { allowed: false, remaining: 0, resetInMs };
  }

  // Registrar la solicitud actual
  entry.timestamps.push(now);
  const remaining = config.maxRequests - entry.timestamps.length;

  return { allowed: true, remaining, resetInMs: 0 };
}

/**
 * Extrae la IP del cliente desde los headers de Next.js.
 * Utiliza x-forwarded-for (proxies/CDN) con fallback a x-real-ip.
 *
 * @param req - Objeto Request de Next.js.
 * @returns   - Dirección IP como string, o 'unknown' si no se puede determinar.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    // x-forwarded-for puede contener múltiples IPs separadas por coma
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Configuraciones predefinidas por tipo de endpoint.
 */
export const RATE_LIMIT_CONFIGS = {
  /** IA Gemini/Groq: 10 solicitudes por minuto */
  AI: { maxRequests: 10, windowMs: 60_000 } satisfies RateLimitConfig,
  /** Subida de archivos: 5 archivos por minuto */
  UPLOAD: { maxRequests: 5, windowMs: 60_000 } satisfies RateLimitConfig,
  /** RAG: 8 solicitudes por minuto */
  RAG: { maxRequests: 8, windowMs: 60_000 } satisfies RateLimitConfig,
} as const;
