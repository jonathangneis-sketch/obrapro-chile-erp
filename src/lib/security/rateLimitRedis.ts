/**
 * ObraPro Chile — Rate Limiter con Upstash Redis
 *
 * Reemplaza el Map in-memory del proxy (que no funciona en serverless/múltiples instancias).
 * Usa Redis atómico para que el rate limiting persista entre instancias y reinicios.
 *
 * Configuración:
 *   UPSTASH_REDIS_REST_URL  → desde console.upstash.com → tu base de datos → REST API
 *   UPSTASH_REDIS_REST_TOKEN → desde la misma pantalla
 *
 * Si las vars no están configuradas, cae en modo degradado (sin rate limiting).
 * Esto garantiza que el middleware nunca bloquee el arranque del servidor en dev.
 *
 * Límites configurados:
 *   /api/auth/*  → 10 requests / 60s  (protege contra fuerza bruta en login)
 *   /api/*       → 120 requests / 60s (uso normal de API)
 *   default      → 300 requests / 60s (páginas y assets)
 */

import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

// ── Singleton perezoso — se construye solo si las vars están presentes ─────────
let _redis: Redis | null = null;
let _limiters: Record<string, Ratelimit> | null = null;

function getRedis(): Redis | null {
  if (_redis) return _redis;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token || url === "PENDIENTE" || token === "PENDIENTE") {
    return null; // Modo degradado: sin Redis configurado
  }

  _redis = new Redis({ url, token });
  return _redis;
}

function getLimiters(): Record<string, Ratelimit> | null {
  if (_limiters) return _limiters;

  const redis = getRedis();
  if (!redis) return null;

  _limiters = {
    // /api/auth/* — límite estricto contra fuerza bruta
    auth: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "60 s"),
      analytics: false,
      prefix: "rl:auth",
    }),
    // /api/* — límite generoso para uso normal
    api: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(120, "60 s"),
      analytics: false,
      prefix: "rl:api",
    }),
    // Resto (páginas, assets) — muy generoso
    default: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(300, "60 s"),
      analytics: false,
      prefix: "rl:default",
    }),
  };

  return _limiters;
}

// ── Tipos ─────────────────────────────────────────────────────────────────────
export interface RateLimitResult {
  /** true = request permitido, false = bloqueado */
  allowed: boolean;
  /** Segundos hasta que el cliente pueda reintentar (solo si allowed=false) */
  retryAfterSeconds: number;
  /** true = Redis no configurado, se usó fallback permisivo */
  degraded: boolean;
}

// ── API pública ────────────────────────────────────────────────────────────────

/**
 * Verifica si el request está dentro del límite de tasa.
 * Thread-safe gracias a las operaciones atómicas de Redis (INCR + EXPIRE).
 *
 * @param ip   IP del cliente (ya extraída y saneada)
 * @param pathname  Path del request (ej: "/api/auth/login")
 * @returns RateLimitResult
 */
export async function checkRateLimitRedis(
  ip: string,
  pathname: string,
): Promise<RateLimitResult> {
  const limiters = getLimiters();

  // Modo degradado: sin Redis no hay rate limiting (fail-open en dev)
  if (!limiters) {
    return { allowed: true, retryAfterSeconds: 0, degraded: true };
  }

  // Seleccionar el limiter según el path
  let limiter: Ratelimit;
  if (pathname.startsWith("/api/auth")) {
    limiter = limiters.auth;
  } else if (pathname.startsWith("/api")) {
    limiter = limiters.api;
  } else {
    limiter = limiters.default;
  }

  try {
    const { success, reset } = await limiter.limit(ip);
    const retryAfterSeconds = success ? 0 : Math.max(0, Math.ceil((reset - Date.now()) / 1000));
    return { allowed: success, retryAfterSeconds, degraded: false };
  } catch {
    // Si Redis falla (timeout, red), fail-open: no bloquear al usuario
    return { allowed: true, retryAfterSeconds: 0, degraded: true };
  }
}

/**
 * ¿Está Redis configurado?
 * Útil para logging y health checks.
 */
export function isRateLimitConfigured(): boolean {
  return getRedis() !== null;
}
