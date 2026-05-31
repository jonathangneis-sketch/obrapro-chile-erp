import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * MIDDLEWARE — ESTUDIOS MVP
 * ─────────────────────────────────────────────────────────────────────
 * Protege todas las rutas bajo /dashboard contra acceso sin sesión.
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
 * Actualizaciones de middleware deben ejecutarse con:
 *   npm run dev (recarga automática en desarrollo)
 * ─────────────────────────────────────────────────────────────────────
 */

/** Cookies válidas que indican sesión activa. */
const SESSION_COOKIES = ['__session', 'session_active', 'guest_session'] as const;

/**
 * Verifica si la request tiene al menos una cookie de sesión con valor.
 * No valida criptográficamente el token — eso lo hace Firebase en el cliente.
 * El middleware solo decide si mostrar la pantalla de login o no.
 */
function hasActiveSession(request: NextRequest): boolean {
  return SESSION_COOKIES.some(name => {
    const value = request.cookies.get(name)?.value;
    return value && value.length > 0;
  });
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rutas estáticas y de sistema — siempre pasan sin verificación
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname === '/favicon.ico' ||
    pathname === '/manifest.json'
  ) {
    return NextResponse.next();
  }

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
     * Aplica este middleware a todas las rutas EXCEPTO:
     * - Archivos estáticos de Next.js (_next/static, _next/image)
     * - favicon.ico
     * Ref: https://nextjs.org/docs/app/building-your-application/routing/middleware
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
