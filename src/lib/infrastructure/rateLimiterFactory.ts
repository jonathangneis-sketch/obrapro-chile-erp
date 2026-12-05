import { avisarLimitadorDegradado } from "./avisoLimitadorDegradado";
import { IRateLimiter } from "./IRateLimiter";
import { InMemoryRateLimiter } from "./inMemoryRateLimiter";
import { UpstashRateLimiter } from "./upstashRateLimiter";

/**
 * Devuelve la implementación de rate limiting correcta según el entorno.
 *
 * - Producción con Upstash configurado → UpstashRateLimiter (persistente cross-instancia)
 * - Desarrollo / sin env vars          → InMemoryRateLimiter (suficiente para una instancia)
 *
 * Variables de entorno soportadas (en orden de prioridad):
 *   1. UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN   (convención Upstash SDK)
 *   2. KV_REST_API_URL + KV_REST_API_TOKEN                  (lo que inyecta Vercel KV / @vercel/kv)
 *
 * Ambos apuntan al mismo Redis — son solo diferentes nombres de las mismas credenciales.
 * Tener ambos como fallback evita tener que renombrar vars en Vercel Dashboard.
 */
export function createRateLimiter(): IRateLimiter {
  // Prioridad 1: vars canónicas de Upstash SDK
  // Prioridad 2: vars que inyecta la integración Vercel KV (Upstash bajo el capó)
  const url =
    process.env.UPSTASH_REDIS_REST_URL ??
    process.env.KV_REST_API_URL;

  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    process.env.KV_REST_API_TOKEN;

  if (url && token) {
    return new UpstashRateLimiter(url, token);
  }

  if (process.env.NODE_ENV === "production") {
    console.warn(
      "[RateLimiter] Ninguna var de Upstash configurada " +
        "(UPSTASH_REDIS_REST_URL/TOKEN ni KV_REST_API_URL/TOKEN) — usando InMemory. " +
        "El rate limiting no funcionará correctamente en producción multi-instancia.",
    );
    avisarLimitadorDegradado(
      "sin_upstash_en_produccion",
      "No hay variables de Upstash/KV en producción: el limitador usa memoria por instancia.",
    );
  }

  return new InMemoryRateLimiter();
}
