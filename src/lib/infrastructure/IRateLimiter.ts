export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInMs: number;
}

/**
 * Interfaz Desacoplada para Rate Limiting.
 * Cumple con el principio Open/Closed de SOLID.
 * Permite cambiar fácilmente la implementación (In-Memory, Upstash, Redis, etc.)
 */
export interface IRateLimiter {
  /**
   * Evalúa si una clave tiene solicitudes disponibles en la ventana actual.
   * @param key Identificador único (Ej: IP, UID)
   * @param config Configuración de límites (maxRequests, windowMs)
   */
  checkLimit(
    key: string,
    config: RateLimitConfig,
  ): Promise<RateLimitResult> | RateLimitResult;
}
