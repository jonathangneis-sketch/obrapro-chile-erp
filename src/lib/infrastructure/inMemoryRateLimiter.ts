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
  private ultimaLimpieza = Date.now();

  /** Tope de claves guardadas; pasado esto se descartan las más viejas. */
  static readonly MAX_CLAVES = 10_000;

  /**
   * Libera claves cuya ventana ya venció (evita que la memoria crezca para
   * siempre, p. ej. con muchas IP distintas mientras Redis está caído). Corre
   * como máximo una vez por ventana.
   */
  private limpiar(now: number, windowMs: number): void {
    if (now - this.ultimaLimpieza < windowMs && this.store.size <= InMemoryRateLimiter.MAX_CLAVES) return;
    this.ultimaLimpieza = now;
    for (const [k, e] of this.store) {
      const ultimo = e.timestamps[e.timestamps.length - 1];
      if (ultimo === undefined || ultimo <= now - windowMs) this.store.delete(k);
    }
    // Si aun así se pasa del tope, se descartan las primeras (las más antiguas en insertarse).
    let sobran = this.store.size - InMemoryRateLimiter.MAX_CLAVES;
    for (const k of this.store.keys()) {
      if (sobran-- <= 0) break;
      this.store.delete(k);
    }
  }

  checkLimit(key: string, config: RateLimitConfig): RateLimitResult {
    const now = Date.now();
    const windowStart = now - config.windowMs;
    this.limpiar(now, config.windowMs);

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
