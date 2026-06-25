import { RateLimitConfig, RateLimitResult } from "./IRateLimiter";
import { createRateLimiter } from "./rateLimiterFactory";

// Re-export para compatibilidad con tests existentes e importaciones externas
export { InMemoryRateLimiter } from "./inMemoryRateLimiter";

// Instancia global — usa Upstash si está configurado, InMemory como fallback
export const rateLimiter = createRateLimiter();

/**
 * Shorthand funcional para rutas existentes.
 * Soporta implementaciones síncronas y asíncronas.
 */
export async function checkRateLimit(key: string, config: RateLimitConfig): Promise<RateLimitResult> {
  return rateLimiter.checkLimit(key, config);
}

/**
 * Extrae la IP del cliente desde los headers de Next.js.
 * Usa x-forwarded-for (proxies/CDN) con fallback a x-real-ip.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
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
  /** Auth endpoints (login): 10 intentos/min por IP — protección brute force */
  AUTH: { maxRequests: 10, windowMs: 60_000 } satisfies RateLimitConfig,
  /** APIs REST generales (APU, Resources): 60 req/min por uid:ip */
  DEFAULT: { maxRequests: 60, windowMs: 60_000 } satisfies RateLimitConfig,
} as const;
