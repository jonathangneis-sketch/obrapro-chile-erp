import { IRateLimiter, RateLimitConfig, RateLimitResult } from "./IRateLimiter";

interface WindowEntry {
  timestamps: number[];
}

/**
 * Rate limiter de ventana deslizante en memoria.
 * Funciona correctamente en instancias únicas de servidor (desarrollo, servidor monolítico).
 * En Vercel serverless cada función es un proceso independiente — usar UpstashRateLimiter.
 */
export class InMemoryRateLimiter implements IRateLimiter {
  private store = new Map<string, WindowEntry>();

  checkLimit(key: string, config: RateLimitConfig): RateLimitResult {
    const now = Date.now();
    const windowStart = now - config.windowMs;

    let entry = this.store.get(key);
    if (!entry) {
      entry = { timestamps: [] };
      this.store.set(key, entry);
    }

    entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

    if (entry.timestamps.length >= config.maxRequests) {
      const oldestTimestamp = entry.timestamps[0];
      const resetInMs = config.windowMs - (now - oldestTimestamp);
      return { allowed: false, remaining: 0, resetInMs };
    }

    entry.timestamps.push(now);
    const remaining = config.maxRequests - entry.timestamps.length;
    return { allowed: true, remaining, resetInMs: 0 };
  }
}
