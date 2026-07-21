import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyFirebaseToken } from "@/lib/auth/verifySession";

// ─────────────────────────────────────────────────────────────────────────────
//  ObraPro Chile — Proxy (Middleware Next 16+)
//  Rate Limiting + Bot Detection + Security Headers + JWT Auth
// ─────────────────────────────────────────────────────────────────────────────

const ipStore = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMITS = {
  auth: { limit: 10, windowMs: 60_000 },
  api: { limit: 120, windowMs: 60_000 },
  default: { limit: 300, windowMs: 60_000 },
};

function getRateLimit(pathname: string) {
  if (pathname.startsWith("/api/auth")) return RATE_LIMITS.auth;
  if (pathname.startsWith("/api")) return RATE_LIMITS.api;
  return RATE_LIMITS.default;
}

function getClientIP(req: NextRequest): string {
  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

function checkRateLimit(ip: string, pathname: string): boolean {
  const { limit, windowMs } = getRateLimit(pathname);
  const now = Date.now();
  const key = `${ip}:${pathname.startsWith("/api/auth") ? "auth" : pathname.startsWith("/api") ? "api" : "default"}`;
  const entry = ipStore.get(key);

  if (!entry || now - entry.windowStart > windowMs) {
    ipStore.set(key, { count: 1, windowStart: now });
    return true;
  }
  entry.count++;
  if (entry.count > limit) return false;
  return true;
}

let lastCleanup = Date.now();
function maybeCleanup() {
  const now = Date.now();
  if (now - lastCleanup > 300_000) {
    lastCleanup = now;
    for (const [key, entry] of ipStore.entries()) {
      if (now - entry.windowStart > 120_000) ipStore.delete(key);
    }
  }
}

const BAD_BOTS = /sqlmap|nikto|nmap|masscan|zgrab|curl\/7\.[0-4]/i;

export async function proxy(request: NextRequest) {
  maybeCleanup();
  const { pathname } = request.nextUrl;
  const ip = getClientIP(request);
  const ua = request.headers.get("user-agent") || "";

  // 1. Bloquear bots
  if (BAD_BOTS.test(ua)) return new NextResponse("Forbidden", { status: 403 });

  // 2. Rate limiting
  if (pathname.startsWith("/api")) {
    if (!checkRateLimit(ip, pathname)) {
      const { windowMs } = getRateLimit(pathname);
      return new NextResponse(
        JSON.stringify({ error: "Too Many Requests. Intenta de nuevo." }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(Math.ceil(windowMs / 1000)),
          },
        },
      );
    }
  }

  // 3. Archivos sensibles
  const BLOCKED_PATHS = [
    "/.env",
    "/.git",
    "/serviceAccountKey",
    "/firebase-adminsdk",
    "/wp-admin",
    "/phpmyadmin",
    "/.htaccess",
  ];
  if (BLOCKED_PATHS.some((p) => pathname.includes(p)))
    return new NextResponse("Not Found", { status: 404 });

  let res = NextResponse.next();

  // 4. Autenticación en /dashboard
  if (pathname.startsWith("/dashboard")) {
    const token = request.cookies.get("__session")?.value;
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      res = NextResponse.redirect(loginUrl);
    } else {
      const isValid = await verifyFirebaseToken(token);
      if (!isValid) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("callbackUrl", pathname);
        res = NextResponse.redirect(loginUrl);
        res.cookies.delete("__session");
        res.cookies.delete("session_active");
        res.cookies.delete("guest_session");
      }
    }
  }

  // 5. Security Headers
  res.headers.set("X-Request-ID", crypto.randomUUID());
  res.headers.set("X-Permitted-Cross-Domain-Policies", "none");
  res.headers.set("Cross-Origin-Embedder-Policy", "unsafe-none");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json).*)"],
};
