import { IRateLimiter } from "./IRateLimiter";
import { InMemoryRateLimiter } from "./inMemoryRateLimiter";
import { UpstashRateLimiter } from "./upstashRateLimiter";

/**
 * Devuelve la implementación de rate limiting correcta según el entorno.
 *
 * - Producción con Upstash configurado → UpstashRateLimiter (persistente cross-instancia)
 * - Desarrollo / sin env vars          → InMemoryRateLimiter (suficiente para una instancia)
 *
 * Variables de entorno requeridas para Upstash:
 *   UPSTASH_REDIS_REST_URL
 *   UPSTASH_REDIS_REST_TOKEN
 */
export function createRateLimiter(): IRateLimiter {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    return new UpstashRateLimiter(url, token);
  }

  if (process.env.NODE_ENV === "production") {
    console.warn(
      "[RateLimiter] UPSTASH_REDIS_REST_URL/TOKEN no configurados — usando InMemory. " +
        "El rate limiting no funcionará correctamente en producción multi-instancia.",
    );
  }

  return new InMemoryRateLimiter();
}
