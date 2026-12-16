import { avisarLimitadorDegradado } from "./avisoLimitadorDegradado";
import { IRateLimiter } from "./IRateLimiter";
import { InMemoryRateLimiter } from "./inMemoryRateLimiter";
import { resolverConfigRedis } from "./redisConfig";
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
 *
 * Si Redis está configurado pero NO responde: ver `UpstashRateLimiter` (respaldo
 * en memoria por instancia; no deja pasar todo sin límite).
 */
export function createRateLimiter(): IRateLimiter {
  // Misma regla que el middleware (src/lib/security/rateLimitRedis.ts): una sola
  // función decide qué variables se leen. Ver redisConfig.ts.
  const config = resolverConfigRedis();

  if (config) {
    return new UpstashRateLimiter(config.url, config.token);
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
