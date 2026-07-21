/**
 * ObraPro Chile — Reintentos con backoff exponencial + jitter.
 *
 * Uso principal: llamadas a LLM (Gemini) y otras APIs externas que fallan de
 * forma TEMPORAL (429 rate limit del proveedor, 503 sobrecarga, cortes de red).
 * Sin esto, un hipo transitorio del proveedor se traducía en un error 500 al
 * usuario — inaceptable en una demo o en producción. Solo reintenta errores
 * transitorios; los errores permanentes (400, auth) fallan de inmediato.
 *
 * Hallazgo de auditoría (ENTERPRISE_PRODUCTION_AUDIT): "Las consultas externas
 * a los LLMs no disponen de mecanismos automáticos de reintento ante fallos
 * temporales (HTTP 429 o 503)." — cerrado con este utilitario.
 */

export interface RetryOptions {
  /** Reintentos adicionales tras el primer intento. Default 2 (3 intentos totales). */
  retries?: number;
  /** Retardo base en ms para el backoff exponencial. Default 400. */
  baseDelayMs?: number;
  /** Retardo máximo en ms entre intentos. Default 4000. */
  maxDelayMs?: number;
}

/** Determina si un error justifica reintentar (transitorio) o no (permanente). */
export function isTransientError(err: unknown): boolean {
  const status =
    (err as { status?: number })?.status ??
    (err as { response?: { status?: number } })?.response?.status;
  if (status === 429 || status === 500 || status === 503) return true;

  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|500|503)\b|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|network|overloaded|unavailable|temporarily|timeout|deadline/i.test(
    msg,
  );
}

/**
 * Ejecuta `fn` reintentando ante errores transitorios con backoff exponencial
 * + jitter. Reintenta 2 veces por defecto (3 intentos totales).
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: RetryOptions = {},
): Promise<T> {
  const retries = opts.retries ?? 2;
  const base = opts.baseDelayMs ?? 400;
  const max = opts.maxDelayMs ?? 4000;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === retries || !isTransientError(err)) break;
      // backoff exponencial (400, 800, 1600…) acotado + jitter para no
      // sincronizar reintentos de múltiples clientes.
      const delay =
        Math.min(max, base * 2 ** attempt) + Math.floor(Math.random() * 150);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastErr;
}
