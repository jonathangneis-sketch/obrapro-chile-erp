/**
 * OBRAPRO CHILE — Security Layer: API Utilities
 * Helpers de IP, organizacion y respuestas estandar para API routes.
 *
 * SEGURIDAD: hasValidSession() fue eliminada — era una cookie-check optimista
 * sin validacion criptografica. Para autenticacion real usar verifyRequestAuth()
 * de @/lib/auth/apiAuth (validacion JWT con JWKS de Google).
 */

import { NextRequest } from "next/server";

/**
 * Extrae la IP real del request (considera proxies de Vercel/Cloudflare).
 */
export function getClientIP(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

// `getOrganizationId(req)` se eliminó (30-dic-2026): leía la organización de
// un header que manda el cliente. Nadie la usaba, pero era una trampa: la
// organización sale SIEMPRE del token verificado (verifyRequestAuth /
// verificarSesionStaff), nunca de la petición.

/**
 * Respuesta estandar 429 para rate limit excedido.
 */
export function rateLimitedResponse(retryAfterSec: number) {
  return Response.json(
    {
      error: "Demasiadas solicitudes. Espera antes de reintentar.",
      code: "RATE_LIMITED",
    },
    { status: 429, headers: { "Retry-After": retryAfterSec.toString() } },
  );
}

/**
 * Respuesta estandar 400 para input invalido.
 */
export function badRequestResponse(message: string) {
  return Response.json(
    { error: message, code: "BAD_REQUEST" },
    { status: 400 },
  );
}
