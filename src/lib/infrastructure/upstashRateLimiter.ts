import { avisarLimitadorDegradado } from "./avisoLimitadorDegradado";
import { IRateLimiter, RateLimitConfig, RateLimitResult } from "./IRateLimiter";

/**
 * Rate limiter de ventana fija usando Upstash Redis REST API.
 * No requiere SDK adicional — usa fetch nativo.
 *
 * Algoritmo: SET NX (crea clave con TTL si no existe) + INCR (atomic)
 * en pipeline. La ventana se resetea automáticamente al expirar el TTL.
 *
 * Requiere env vars:
 *   UPSTASH_REDIS_REST_URL   → https://<tu-instancia>.upstash.io
 *   UPSTASH_REDIS_REST_TOKEN → token de autenticación
 */
export class UpstashRateLimiter implements IRateLimiter {
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  async checkLimit(
    key: string,
    config: RateLimitConfig,
  ): Promise<RateLimitResult> {
    const redisKey = `obrapro:rl:${key}`;
    const windowSeconds = Math.ceil(config.windowMs / 1000);

    try {
      // Pipeline: [SET NX con TTL, INCR]. SET NX solo aplica si la clave no existe,
      // preservando el TTL original de la ventana en requests subsiguientes.
      const pipeline = [
        ["SET", redisKey, "0", "EX", String(windowSeconds), "NX"],
        ["INCR", redisKey],
      ];

      const res = await fetch(`${this.url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(pipeline),
      });

      if (!res.ok) throw new Error(`Upstash error: ${res.status}`);

      // Response: [{ result: "OK" | null }, { result: count }]
      const data = (await res.json()) as [
        { result: unknown },
        { result: number },
      ];
      const count = data[1]?.result ?? 1;

      if (count > config.maxRequests) {
        // TTL restante para calcular resetInMs
        const ttl = await this.getTTL(redisKey);
        return { allowed: false, remaining: 0, resetInMs: ttl * 1000 };
      }

      return {
        allowed: true,
        remaining: config.maxRequests - count,
        resetInMs: 0,
      };
    } catch (err) {
      // Si Upstash falla, permitir la request para no bloquear el servicio
      console.error("[UpstashRateLimiter] Error — permitiendo request:", err);
      avisarLimitadorDegradado(
        "upstash_fallo",
        `Upstash respondió con error y se dejó pasar la petición: ${err instanceof Error ? err.message : String(err)}`,
      );
      return { allowed: true, remaining: config.maxRequests - 1, resetInMs: 0 };
    }
  }

  private async getTTL(key: string): Promise<number> {
    try {
      const res = await fetch(`${this.url}/ttl/${key}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      if (!res.ok) return 60;
      const data = (await res.json()) as { result: number };
      return Math.max(data.result ?? 60, 0);
    } catch {
      return 60;
    }
  }
}
