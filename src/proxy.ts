import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verificarTokenEdge, esTokenDePortal } from "@/lib/auth/verifySession";
import { checkRateLimitRedis, isRateLimitConfigured } from "@/lib/security/rateLimitRedis";

// ─────────────────────────────────────────────────────────────────────────────
//  ObraPro Chile — Proxy (Middleware Next 16+)
//  Rate Limiting + Bot Detection + Security Headers + JWT Auth
// ─────────────────────────────────────────────────────────────────────────────

// ─── Rate Limiting ───────────────────────────────────────────────────────────
//
// PRIMARIO: Upstash Redis (sliding window, persiste entre instancias serverless)
// FALLBACK:  Map in-memory (funciona en dev local o si Redis no está configurado)
//
// Cuándo usar cada uno:
//   - Producción (Vercel / Cloud Run)  → Redis (configurar UPSTASH_* en env)
//   - Desarrollo local                 → Map in-memory (automático, sin config)

// Fallback in-memory (para desarrollo sin Redis configurado)
const _ipStore = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMITS = {
  auth:    { limit: 10,  windowMs: 60_000 },
  api:     { limit: 120, windowMs: 60_000 },
  default: { limit: 300, windowMs: 60_000 },
};

function _getRateLimitCfg(pathname: string) {
  if (pathname.startsWith("/api/auth") || pathname.startsWith("/login")) return RATE_LIMITS.auth;
  if (pathname.startsWith("/api")) return RATE_LIMITS.api;
  return RATE_LIMITS.default;
}

function _checkRateLimitLocal(ip: string, pathname: string): boolean {
  const { limit, windowMs } = _getRateLimitCfg(pathname);
  const now = Date.now();
  const bucket = pathname.startsWith("/api/auth") || pathname.startsWith("/login") ? "auth"
    : pathname.startsWith("/api") ? "api" : "default";
  const key = `${ip}:${bucket}`;
  const entry = _ipStore.get(key);
  if (!entry || now - entry.windowStart > windowMs) {
    _ipStore.set(key, { count: 1, windowStart: now });
    return true;
  }
  entry.count++;
  return entry.count <= limit;
}

let _lastCleanup = Date.now();
function _maybeCleanupLocal() {
  const now = Date.now();
  if (now - _lastCleanup > 300_000) {
    _lastCleanup = now;
    for (const [key, entry] of _ipStore.entries()) {
      if (now - entry.windowStart > 120_000) _ipStore.delete(key);
    }
  }
}

function getClientIP(req: NextRequest): string {
  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

const BAD_BOTS = /sqlmap|nikto|nmap|masscan|zgrab|curl\/7\.[0-4]/i;

export async function proxy(request: NextRequest) {
  _maybeCleanupLocal();
  const { pathname } = request.nextUrl;
  const ip = getClientIP(request);
  const ua = request.headers.get("user-agent") || "";

  // 0. STAGING GUARD — Basic Auth + X-Robots-Tag
  //
  // Si STAGING_PASSWORD está configurada Y el dominio no es obrapro.cl,
  // se asume entorno de staging / preview. Se aplican dos capas:
  //   a) HTTP Basic Auth: cualquier visitante necesita usuario+contraseña.
  //   b) X-Robots-Tag: noindex en TODA respuesta (cubre crawlers que ignoran <meta>).
  //
  // Para activar: añade STAGING_PASSWORD a las Environment Variables de
  // Vercel → Preview. El usuario de Basic Auth es "obrapro".
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const isProduction = appUrl.includes("obrapro.cl");
  const stagingPassword = process.env.STAGING_PASSWORD;

  if (!isProduction && stagingPassword && !pathname.startsWith("/_next") && pathname !== "/favicon.ico") {
    const authHeader = request.headers.get("authorization");
    const isBasicAuth = authHeader?.startsWith("Basic ") ?? false;

    if (isBasicAuth) {
      try {
        const decoded = atob(authHeader!.slice(6));
        const colonIdx = decoded.indexOf(":");
        const user = decoded.slice(0, colonIdx);
        const pass = decoded.slice(colonIdx + 1);
        if (user !== "obrapro" || pass !== stagingPassword) {
          return new NextResponse("Unauthorized", {
            status: 401,
            headers: { "WWW-Authenticate": 'Basic realm="ObraPro Staging"' },
          });
        }
      } catch {
        return new NextResponse("Unauthorized", {
          status: 401,
          headers: { "WWW-Authenticate": 'Basic realm="ObraPro Staging"' },
        });
      }
    } else {
      return new NextResponse("Authentication Required", {
        status: 401,
        headers: {
          "WWW-Authenticate": 'Basic realm="ObraPro Staging"',
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      });
    }
  }

  // 1. Bloquear bots
  if (BAD_BOTS.test(ua)) return new NextResponse("Forbidden", { status: 403 });

  // 2. Rate limiting — rutas API + /login
  const needsRateLimit = pathname.startsWith("/api") || pathname.startsWith("/login");
  if (needsRateLimit) {
    let allowed = true;
    let retryAfterSeconds = 60;

    if (isRateLimitConfigured()) {
      // PRIMARIO: Redis (serverless-safe, persiste entre instancias)
      const result = await checkRateLimitRedis(ip, pathname);
      allowed = result.allowed;
      retryAfterSeconds = result.retryAfterSeconds;
    } else {
      // FALLBACK: Map in-memory (desarrollo local)
      allowed = _checkRateLimitLocal(ip, pathname);
    }

    if (!allowed) {
      return new NextResponse(
        JSON.stringify({ error: "Too Many Requests. Intenta de nuevo." }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(retryAfterSeconds),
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
      /**
       * Antes esto era `verifyFirebaseToken(token)`, que solo comprueba firma,
       * emisor y audiencia. Cualquier token del proyecto Firebase pasaba —
       * incluido el de un trabajador del Portal, que es una cuenta del MISMO
       * proyecto. Un trabajador podía entrar al panel del empleador.
       *
       * Ahora se leen los claims: un token con `portal: true` pertenece a la
       * otra aplicación y se manda a su propio login, no al del ERP.
       */
      const claims = await verificarTokenEdge(token);
      const isValid = claims !== null && !esTokenDePortal(claims);
      if (esTokenDePortal(claims)) {
        const portalUrl = new URL("/portal", request.url);
        res = NextResponse.redirect(portalUrl);
        res.cookies.delete("__session");
        res.cookies.delete("session_active");
      } else if (!isValid) {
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

  // 6. Anti-indexing en staging — header HTTP (cubre crawlers que ignoran <meta>)
  if (!isProduction) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json).*)"],
};
