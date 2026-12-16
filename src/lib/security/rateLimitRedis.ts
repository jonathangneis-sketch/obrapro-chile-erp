/**
 * ObraPro Chile — Rate Limiter con Upstash Redis
 *
 * Reemplaza el Map in-memory del proxy (que no funciona en serverless/múltiples instancias).
 * Usa Redis atómico para que el rate limiting persista entre instancias y reinicios.
 *
 * Configuración (una sola regla, ver `redisConfig.ts`):
 *   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN   (console.upstash.com → REST API)
 *   o, si no están, KV_REST_API_URL / KV_REST_API_TOKEN (lo que inyecta Vercel).
 *
 * MODO DEGRADADO (sin variables, o Redis lento/caído): este módulo devuelve
 * `degraded: true` y el middleware aplica un límite EN MEMORIA de la instancia
 * (nunca "todo permitido"). Cada consulta a Redis espera como máximo 1,5 s y,
 * tras una falla, se salta Redis 30 s para no demorar cada petición.
 *
 * Límites configurados:
 *   /api/auth/*  → 10 requests / 60s  (protege contra fuerza bruta en login)
 *   /api/*       → 120 requests / 60s (uso normal de API)
 *   default      → 300 requests / 60s (páginas y assets)
 */

import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { resolverConfigRedis, TIMEOUT_REDIS_MS } from "@/lib/infrastructure/redisConfig";

// ── Singleton perezoso — se construye solo si las vars están presentes ─────────
let _redis: Redis | null = null;
let _limiters: Record<string, Ratelimit> | null = null;

function getRedis(): Redis | null {
  if (_redis) return _redis;

  const config = resolverConfigRedis();
  if (!config) {
    return null; // Modo degradado: sin Redis configurado
  }

  _redis = new Redis({ url: config.url, token: config.token });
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
  /**
   * true = Redis no configurado o no respondió: este resultado NO es válido y
   * quien llama debe aplicar su límite en memoria (el middleware lo hace).
   */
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
/** Hasta cuándo se salta Redis tras una falla (ms desde epoch). */
let _redisCaidoHasta = 0;
const PAUSA_TRAS_FALLA_MS = 30_000;
let _ultimoAviso = 0;

export async function checkRateLimitRedis(
  ip: string,
  pathname: string,
): Promise<RateLimitResult> {
  const limiters = getLimiters();

  // Modo degradado: sin Redis el middleware usa su límite en memoria.
  if (!limiters) {
    return { allowed: true, retryAfterSeconds: 0, degraded: true };
  }

  // Redis falló hace poco: no esperar otro timeout en cada petición.
  if (Date.now() < _redisCaidoHasta) {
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

  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    const tope = new Promise<never>((_, rechazar) => {
      temporizador = setTimeout(() => rechazar(new Error("timeout de Redis")), TIMEOUT_REDIS_MS);
    });
    const { success, reset } = await Promise.race([limiter.limit(ip), tope]);
    const retryAfterSeconds = success ? 0 : Math.max(0, Math.ceil((reset - Date.now()) / 1000));
    return { allowed: success, retryAfterSeconds, degraded: false };
  } catch {
    // Redis falló (timeout, red, 5xx): NO se deja pasar sin límite. Se marca
    // degradado y el middleware aplica el límite en memoria de esta instancia.
    const ahora = Date.now();
    _redisCaidoHasta = ahora + PAUSA_TRAS_FALLA_MS;
    if (ahora - _ultimoAviso > 60_000) {
      _ultimoAviso = ahora;
      console.warn("[RateLimit] Redis no respondió: se usa límite en memoria por instancia durante 30 s.");
    }
    return { allowed: true, retryAfterSeconds: 0, degraded: true };
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}

/** Solo para pruebas. */
export function reiniciarEstadoRateLimitRedis(): void {
  _redis = null;
  _limiters = null;
  _redisCaidoHasta = 0;
  _ultimoAviso = 0;
}

/**
 * ¿Está Redis configurado?
 * Útil para logging y health checks.
 */
export function isRateLimitConfigured(): boolean {
  return getRedis() !== null;
}
