import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * MIDDLEWARE — ESTUDIOS MVP
 * Next.js middleware (src/middleware.ts) — protege /dashboard contra accesos sin sesión.
 *
 * Cookies reconocidas:
 *   - __session          → Firebase ID Token (Firebase Hosting convention)
 *   - session_active     → Google OAuth (AuthContext onAuthStateChanged)
 *   - guest_session      → Modo invitado (AuthContext signInAsGuest)
 *   - local_user_session → Sesión local legacy
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Solo proteger rutas /dashboard
  if (!pathname.startsWith('/dashboard')) {
    return NextResponse.next();
  }

  const firebaseSession =
    request.cookies.get('__session')?.value ||
    request.cookies.get('session_active')?.value;
  const guestSession   = request.cookies.get('guest_session')?.value;
  const localSession   = request.cookies.get('local_user_session')?.value;

  const isAuthenticated = !!(firebaseSession || guestSession || localSession);

  if (!isAuthenticated) {
    const loginUrl = new URL('/', request.url);
    // Preservar la URL destino para redirect post-login
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all /dashboard routes except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     */
    '/dashboard/:path*',
  ],
};
