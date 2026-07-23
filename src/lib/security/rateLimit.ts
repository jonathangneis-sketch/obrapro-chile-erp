/**
 * OBRAPRO CHILE — Security Layer: Rate Limiting (rutas API)
 *
 * Delega en el limiter UNIFICADO de infraestructura (Upstash cuando está
 * configurado, InMemory como fallback) para que el rate limiting sea efectivo
 * cross-instancia en serverless. Un solo backend real para todo el ERP.
 *
 * Conserva la forma de resultado y los headers X-RateLimit-* que ya consumen
 * las rutas, de modo que la migración es un simple `await checkRateLimitAsync`.
 */

import { rateLimiter } from "@/lib/infrastructure/rateLimiter";

export interface RateLimitConfig {
  windowMs: number; // tamaño de la ventana en ms
  max: number; // máximo de requests por ventana
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetIn: number; // ms hasta reset
  limit: number;
}

/**
 * Verifica si un identificador ("endpoint:ip") puede hacer una request.
 * Respaldado por Redis/Upstash cuando está configurado (atómico cross-instancia),
 * con fallback in-memory. Async por la naturaleza de Redis.
 *
 * @param identifier - Clave única: "geocode:192.168.1.1"
 * @param config     - Límites de la ventana
 */
export async function checkRateLimitAsync(
  identifier: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const r = await rateLimiter.checkLimit(identifier, {
    maxRequests: config.max,
    windowMs: config.windowMs,
  });
  return {
    allowed: r.allowed,
    remaining: r.remaining,
    resetIn: r.resetInMs,
    limit: config.max,
  };
}

/**
 * Headers estándar de rate limit para incluir en la respuesta.
 */
export function rateLimitHeaders(
  result: RateLimitResult,
): Record<string, string> {
  return {
    "X-RateLimit-Limit": result.limit.toString(),
    "X-RateLimit-Remaining": result.remaining.toString(),
    "X-RateLimit-Reset": Math.ceil(
      Date.now() / 1000 + result.resetIn / 1000,
    ).toString(),
    ...(result.allowed
      ? {}
      : { "Retry-After": Math.ceil(result.resetIn / 1000).toString() }),
  };
}

// ── Configs predefinidas ─────────────────────────────────────────────────────

/** Geocoding: 10 req/min por IP */
export const GEOCODE_RATE_LIMIT: RateLimitConfig = {
  windowMs: 60_000,
  max: 10,
};

/** API general autenticada: 100 req/min por IP */
export const API_RATE_LIMIT: RateLimitConfig = { windowMs: 60_000, max: 100 };

/** Exportación PDF/DOCX: 20 req/5min por IP */
export const EXPORT_RATE_LIMIT: RateLimitConfig = {
  windowMs: 5 * 60_000,
  max: 20,
};

/** Auth endpoints: 5 intentos/15min por IP */
export const AUTH_RATE_LIMIT: RateLimitConfig = {
  windowMs: 15 * 60_000,
  max: 5,
};
