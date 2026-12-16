import { avisarLimitadorDegradado } from "./avisoLimitadorDegradado";
import { IRateLimiter, RateLimitConfig, RateLimitResult } from "./IRateLimiter";
import { InMemoryRateLimiter } from "./inMemoryRateLimiter";
import { fetchConTimeout } from "./fetchConTimeout";
import { TIMEOUT_REDIS_MS } from "./redisConfig";

/**
 * Rate limiter de ventana fija usando Upstash Redis REST API.
 * No requiere SDK adicional — usa fetch nativo.
 *
 * Algoritmo: SET NX (crea clave con TTL si no existe) + INCR (atomic)
 * en pipeline. La ventana se resetea automáticamente al expirar el TTL.
 *
 * Requiere env vars (o sus equivalentes KV_REST_API_*, ver redisConfig.ts):
 *   UPSTASH_REDIS_REST_URL   → https://<tu-instancia>.upstash.io
 *   UPSTASH_REDIS_REST_TOKEN → token de autenticación
 *
 * SI REDIS NO RESPONDE (caído, lento o con error): cada llamada espera como
 * máximo TIMEOUT_REDIS_MS (1,5 s) y, tras varias fallas seguidas, se salta
 * Redis un rato (interruptor de fetchConTimeout) para no demorar a todos. En
 * ese caso NO se deja pasar todo sin límite: se usa un limitador en MEMORIA de
 * esta instancia con la misma configuración (login, pagos, IA...). Por
 * instancia el límite es menos preciso que el global, pero nunca más estricto
 * que él, así que no bloquea a usuarios legítimos, y frena la fuerza bruta.
 * Además se deja una alerta (avisarLimitadorDegradado).
 */
export class UpstashRateLimiter implements IRateLimiter {
  /** Respaldo en memoria cuando Redis no responde. */
  private readonly respaldo = new InMemoryRateLimiter();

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

      const res = await fetchConTimeout(
        `${this.url}/pipeline`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(pipeline),
        },
        { timeoutMs: TIMEOUT_REDIS_MS, nombreServicio: "upstash", conInterruptor: true },
      );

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
      // Si Upstash falla: respaldo en memoria (no fallar totalmente abierto).
      console.error("[UpstashRateLimiter] Error — usando límite en memoria:", err);
      avisarLimitadorDegradado(
        "upstash_fallo",
        `Upstash no respondió; se aplicó un límite en memoria por instancia: ${err instanceof Error ? err.message : String(err)}`,
      );
      return this.respaldo.checkLimit(key, config);
    }
  }

  private async getTTL(key: string): Promise<number> {
    try {
      const res = await fetchConTimeout(
        `${this.url}/ttl/${key}`,
        { headers: { Authorization: `Bearer ${this.token}` } },
        { timeoutMs: TIMEOUT_REDIS_MS, nombreServicio: "upstash", conInterruptor: true },
      );
      if (!res.ok) return 60;
      const data = (await res.json()) as { result: number };
      return Math.max(data.result ?? 60, 0);
    } catch {
      return 60;
    }
  }
}
