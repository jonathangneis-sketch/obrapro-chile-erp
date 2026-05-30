import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * PROXY / MIDDLEWARE - ESTUDIOS MVP
 * Protege rutas de /dashboard contra accesos sin sesión.
 *
 * Cookies reconocidas:
 *   - session_active   → Google OAuth (AuthContext onAuthStateChanged)
 *   - guest_session    → Modo invitado (AuthContext signInAsGuest)
 *   - __session        → Firebase ID Token (convención oficial Firebase Hosting)
 *   - local_user_session → Sesión local legacy (fallback)
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const firebaseSession =
    request.cookies.get('__session')?.value ||
    request.cookies.get('session_active')?.value;
  const guestSession = request.cookies.get('guest_session')?.value;
  const localSession = request.cookies.get('local_user_session')?.value;

  const hasAccess = !!(firebaseSession || guestSession || localSession);

  if (!hasAccess) {
    // Redirige a /login conservando el destino para volver tras autenticarse
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/memoria/:path*',
  ],
};
