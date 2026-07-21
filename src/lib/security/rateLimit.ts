/**
 * OBRAPRO CHILE — Security Layer: Rate Limiting
 * Sliding window in-memory rate limiter por IP.
 * Compatible con Next.js serverless (cada instancia tiene su propio store).
 */

interface Window {
  count: number;
  resetAt: number;
}

// Store global de ventanas de rate limit
const store = new Map<string, Window>();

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
 * Verifica si un identificador (ip:endpoint) puede hacer una request.
 * @param identifier - Clave única: "geocode:192.168.1.1"
 * @param config     - Límites de la ventana
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig,
): RateLimitResult {
  const now = Date.now();
  const existing = store.get(identifier);

  // Nueva ventana o ventana expirada
  if (!existing || existing.resetAt <= now) {
    const window: Window = { count: 1, resetAt: now + config.windowMs };
    store.set(identifier, window);
    return {
      allowed: true,
      remaining: config.max - 1,
      resetIn: config.windowMs,
      limit: config.max,
    };
  }

  // Ventana activa — verificar límite
  if (existing.count >= config.max) {
    return {
      allowed: false,
      remaining: 0,
      resetIn: existing.resetAt - now,
      limit: config.max,
    };
  }

  existing.count++;
  return {
    allowed: true,
    remaining: config.max - existing.count,
    resetIn: existing.resetAt - now,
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

// Limpieza cada 5 minutos de entradas expiradas
if (typeof setInterval !== "undefined") {
  setInterval(
    () => {
      const now = Date.now();
      for (const [key, window] of store.entries()) {
        if (window.resetAt <= now) store.delete(key);
      }
    },
    5 * 60 * 1000,
  );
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
