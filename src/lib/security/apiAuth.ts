/**
 * OBRAPRO CHILE — Security Layer: API Authentication Helper
 * Valida sesión Firebase en API routes (server-side).
 */

import { NextRequest } from 'next/server';

export type SessionCookie = '__session' | 'session_active' | 'guest_session';

/**
 * Extrae la IP real del request (considera proxies de Vercel/Cloudflare).
 */
export function getClientIP(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    req.headers.get('cf-connecting-ip') ||
    'unknown'
  );
}

/**
 * Verifica que la request tiene alguna cookie de sesión válida.
 * (Validación optimista — la criptográfica ocurre en Firebase en el cliente)
 */
export function hasValidSession(req: NextRequest): boolean {
  const sessionCookies: SessionCookie[] = ['__session', 'session_active', 'guest_session'];
  return sessionCookies.some((name) => {
    const value = req.cookies.get(name)?.value;
    return value && value.length > 10; // mínimo no vacío
  });
}

/**
 * Lee el organizationId del header custom que el cliente debe enviar.
 * Se valida con la sesión Firebase en Firestore Security Rules.
 */
export function getOrganizationId(req: NextRequest): string | null {
  const orgId = req.headers.get('x-organization-id');
  if (!orgId) return null;
  // Solo alfanumérico + guiones (longitud razonable)
  if (!/^[a-zA-Z0-9\-_]{1,64}$/.test(orgId)) return null;
  return orgId;
}

/**
 * Respuesta estándar 401 para APIs no autenticadas.
 */
export function unauthorizedResponse() {
  return Response.json(
    { error: 'No autorizado. Inicia sesión para continuar.', code: 'UNAUTHORIZED' },
    { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } }
  );
}

/**
 * Respuesta estándar 429 para rate limit excedido.
 */
export function rateLimitedResponse(retryAfterSec: number) {
  return Response.json(
    { error: 'Demasiadas solicitudes. Espera antes de reintentar.', code: 'RATE_LIMITED' },
    { status: 429, headers: { 'Retry-After': retryAfterSec.toString() } }
  );
}

/**
 * Respuesta estándar 400 para input inválido.
 */
export function badRequestResponse(message: string) {
  return Response.json(
    { error: message, code: 'BAD_REQUEST' },
    { status: 400 }
  );
}
