import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * PROXY — ESTUDIOS MVP  (antes: middleware.ts)
 * ─────────────────────────────────────────────────────────────────────
 * Protege todas las rutas bajo /dashboard contra acceso sin sesión.
 * Migrado a proxy.ts según convención Next.js 16+.
 *
 * Cookies reconocidas (en orden de prioridad):
 *   __session          → Firebase ID Token (Firebase Hosting convention)
 *   session_active     → Google OAuth (AuthContext onAuthStateChanged)
 *   guest_session      → Firebase Anonymous Auth (AuthContext signInAsGuest)
 *
 * Comportamiento:
 *   - Ruta pública    → pasa sin verificación
 *   - Ruta protegida + sesión válida → pasa
 *   - Ruta protegida + sin sesión    → redirect a / con callbackUrl
 *
 * IMPORTANTE: Este archivo realiza verificaciones "optimistas" (cookie presente).
 * La validación criptográfica del token ocurre en Firebase en el cliente.
 * ─────────────────────────────────────────────────────────────────────
 */

/** Cookies válidas que indican sesión activa. */
const SESSION_COOKIES = ['__session', 'session_active', 'guest_session'] as const;

/**
 * Verifica si la request tiene al menos una cookie de sesión con valor.
 * Verificación optimista — no valida el token criptográficamente.
 */
function hasActiveSession(request: NextRequest): boolean {
  return SESSION_COOKIES.some(name => {
    const value = request.cookies.get(name)?.value;
    return value && value.length > 0;
  });
}

/** Función principal del proxy — renombrada de `middleware` a `proxy` (Next.js 16+). */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Solo aplicar protección a rutas de /dashboard
  if (!pathname.startsWith('/dashboard')) {
    return NextResponse.next();
  }

  if (!hasActiveSession(request)) {
    const loginUrl = new URL('/', request.url);
    // Preservar URL destino para redirect automático post-login
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Aplica este proxy a todas las rutas EXCEPTO archivos estáticos de Next.js.
     * Ref: https://nextjs.org/docs/app/building-your-application/routing/middleware
     */
    '/((?!_next/static|_next/image|favicon.ico|manifest.json).*)',
  ],
};
