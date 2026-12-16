/**
 * ObraPro Chile — Credenciales de Redis (Upstash) en UN solo lugar (EST-08).
 *
 * Antes el middleware leía solo `UPSTASH_REDIS_REST_*` y la fábrica de
 * limitadores de las rutas aceptaba además `KV_REST_API_*` (el nombre que
 * inyecta la integración de Vercel KV/Upstash). Si en Vercel solo existían las
 * `KV_*`, las rutas usaban Redis pero el middleware (login y /api/auth, 10 por
 * minuto) caía a memoria por instancia: el límite dejaba de ser global.
 *
 * Esta función es la ÚNICA que decide qué variables se usan. Orden:
 *   1. UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 *   2. KV_REST_API_URL + KV_REST_API_TOKEN
 * Se toma el primer PAR completo (url y token del mismo origen, nunca mezclados).
 * Valores vacíos o "PENDIENTE" cuentan como no configurados.
 *
 * Sin imports de Node ni de Firebase: se usa también desde el middleware (Edge).
 */

export interface ConfigRedis {
  url: string;
  token: string;
  /** Qué par de variables se usó (para diagnóstico; nunca se imprime el token). */
  origen: "UPSTASH" | "KV";
}

type Entorno = Record<string, string | undefined>;

function valido(v: string | undefined): v is string {
  if (!v) return false;
  const limpio = v.trim();
  return limpio !== "" && limpio.toUpperCase() !== "PENDIENTE";
}

export function resolverConfigRedis(env: Entorno = process.env): ConfigRedis | null {
  const pares: [ConfigRedis["origen"], string, string][] = [
    ["UPSTASH", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
    ["KV", "KV_REST_API_URL", "KV_REST_API_TOKEN"],
  ];
  for (const [origen, nombreUrl, nombreToken] of pares) {
    const url = env[nombreUrl];
    const token = env[nombreToken];
    if (valido(url) && valido(token)) {
      return { url: url.trim(), token: token.trim(), origen };
    }
  }
  return null;
}

/** Tiempo máximo de espera a Redis por consulta (ms). Más que eso = degradado. */
export const TIMEOUT_REDIS_MS = 1_500;
