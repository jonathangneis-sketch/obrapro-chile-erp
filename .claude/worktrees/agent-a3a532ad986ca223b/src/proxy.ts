import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // Check for firebase session or guest session cookie as requested
  const firebaseSession = request.cookies.get('__session')?.value || request.cookies.get('session_active')?.value;
  const guestSession = request.cookies.get('guest_session')?.value;
  const localSession = request.cookies.get('local_user_session')?.value;

  const hasAccess = firebaseSession || guestSession || localSession;

  if (!hasAccess) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths for dashboard and memoria
     */
    '/dashboard/:path*',
    '/memoria/:path*',
  ],
};
