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
export async function checkRateLimit(
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  return rateLimiter.checkLimit(key, config);
}

/** Forma mínima que necesitamos del request — cubre tanto `Request` (Web
 * estándar, sin `.ip`) como `NextRequest` (que sí expone `.ip` en algunos
 * runtimes de Vercel). */
interface RequestWithOptionalIp {
  ip?: string;
  headers: { get(name: string): string | null };
}

/**
 * Extrae la IP del cliente desde los headers de Next.js.
 * Usa x-forwarded-for (proxies/CDN) con fallback a x-real-ip.
 */
export function getClientIp(req: RequestWithOptionalIp): string {
  // En Vercel u otros entornos Next.js serverless, `req.ip` es la fuente segura y protegida.
  if (req.ip) return req.ip;
  
  // Como fallback (ej. local o VPS), leemos x-forwarded-for pero con cuidado.
  // OJO: Si estás detrás de un proxy/CDN, asegúrate de que reescriba estos headers,
  // de lo contrario un atacante podría hacer spoofing enviando un header falso.
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    // Si hay múltiples IPs (proxy chain), usualmente la primera es la original,
    // pero si no confías en el proxy, la última añadida por tu proxy de confianza es la segura.
    // Para simplificar y asumiendo que Vercel setea req.ip:
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}

/**
 * Configuraciones predefinidas por tipo de endpoint.
 */
export const RATE_LIMIT_CONFIGS = {
  /** IA Gemini/Groq: 10 solicitudes por minuto */
  AI: { maxRequests: 10, windowMs: 60_000 } satisfies RateLimitConfig,
  /** Subida de archivos: 5 archivos por minuto */
  UPLOAD: { maxRequests: 5, windowMs: 60_000 } satisfies RateLimitConfig,
  /**
   * Análisis IA de bases de licitación: parsear un PDF + 1 llamada a Gemini
   * es notablemente más caro (tiempo y costo) que una consulta de chat corta
   * — límite más estricto que AI/UPLOAD a propósito.
   */
  BASES_IA: { maxRequests: 5, windowMs: 60_000 } satisfies RateLimitConfig,
  /** RAG: 8 solicitudes por minuto */
  RAG: { maxRequests: 8, windowMs: 60_000 } satisfies RateLimitConfig,
  /** Auth endpoints (login): 10 intentos/min por IP — protección brute force */
  AUTH: { maxRequests: 10, windowMs: 60_000 } satisfies RateLimitConfig,
  /** APIs REST generales (APU, Resources): 60 req/min por uid:ip */
  DEFAULT: { maxRequests: 60, windowMs: 60_000 } satisfies RateLimitConfig,
} as const;
