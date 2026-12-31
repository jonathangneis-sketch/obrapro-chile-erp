import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verificarTokenEdge, esTokenDePortal } from "@/lib/auth/verifySession";
import {
  checkRateLimitRedis,
  isRateLimitConfigured,
} from "@/lib/security/rateLimitRedis";

// ─────────────────────────────────────────────────────────────────────────────
//  ObraPro Chile — Proxy (Middleware Next 16+)
//  Rate Limiting + Bot Detection + Security Headers + JWT Auth
//
//  El archivo se llama `middleware.ts` (no `proxy.ts`) por compatibilidad con
//  el empaquetador de Vercel, que todavía no reconoce la convención `proxy`.
//  Next 16 acepta ambas pero prohíbe tenerlas juntas; la lógica es la misma.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Rate Limiting ───────────────────────────────────────────────────────────
//
// PRIMARIO: Upstash Redis (sliding window, persiste entre instancias serverless)
// FALLBACK:  Map in-memory (dev local, Redis sin configurar, o Redis que no responde:
//            en ese caso se limita por instancia; nunca se deja todo abierto)
//
// Cuándo usar cada uno:
//   - Producción (Vercel / Cloud Run)  → Redis (UPSTASH_* o KV_* en env, ver redisConfig.ts)
//   - Desarrollo local                 → Map in-memory (automático, sin config)

// Fallback in-memory (para desarrollo sin Redis configurado)
const _ipStore = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMITS = {
  auth: { limit: 10, windowMs: 60_000 },
  api: { limit: 120, windowMs: 60_000 },
  default: { limit: 300, windowMs: 60_000 },
};

function _getRateLimitCfg(pathname: string) {
  if (pathname.startsWith("/api/auth") || pathname.startsWith("/login"))
    return RATE_LIMITS.auth;
  if (pathname.startsWith("/api")) return RATE_LIMITS.api;
  return RATE_LIMITS.default;
}

function _checkRateLimitLocal(ip: string, pathname: string): boolean {
  const { limit, windowMs } = _getRateLimitCfg(pathname);
  const now = Date.now();
  const bucket =
    pathname.startsWith("/api/auth") || pathname.startsWith("/login")
      ? "auth"
      : pathname.startsWith("/api")
        ? "api"
        : "default";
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

const BAD_BOTS =
  /sqlmap|nikto|nmap|masscan|zgrab|acunetix|dirbuster|gobuster|nuclei|wpscan|shodan|havij|burpcollaborator|netsparker|openvas|arachni|fuzz/i;
const PATH_TRAVERSAL = /(?:\.{2}[\/\\]|%2e%2e[\/\\]|\.{2}%2f|\.{2}%5c)/i;
const SQLI_XSS_PROBE =
  /(?:union(?:\s+all)?\s+select|information_schema|waitfor\s+delay|sleep\s*\(\d+\)|benchmark\s*\(|<script[\s>]|javascript\s*:)/i;

export async function middleware(request: NextRequest) {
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
  // Producción se reconoce por VERCEL_ENV (igual que layout.tsx y robots.ts),
  // no solo por el dominio: con la app en *.vercel.app, mirar «obrapro.cl»
  // dejaba `X-Robots-Tag: noindex` en todas las respuestas de producción.
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const isProduction =
    process.env.VERCEL_ENV === "production" || appUrl.includes("obrapro.cl");
  const stagingPassword = process.env.STAGING_PASSWORD;

  if (
    !isProduction &&
    stagingPassword &&
    !pathname.startsWith("/_next") &&
    pathname !== "/favicon.ico"
  ) {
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

  // 1. Bloquear bots maliciosos y escáneres de vulnerabilidades
  if (BAD_BOTS.test(ua)) return new NextResponse("Forbidden", { status: 403 });

  // 1.1 Bloquear intentos de path traversal y cargas sospechosas en URL
  const rawSearch = request.nextUrl.search;
  if (
    PATH_TRAVERSAL.test(pathname) ||
    (rawSearch && PATH_TRAVERSAL.test(rawSearch))
  ) {
    return new NextResponse("Bad Request", { status: 400 });
  }

  // Sondas automatizadas de inyección SQL y XSS en query string
  if (rawSearch) {
    let decodedSearch = "";
    try {
      decodedSearch = decodeURIComponent(rawSearch);
    } catch {
      decodedSearch = rawSearch;
    }
    if (SQLI_XSS_PROBE.test(decodedSearch)) {
      return new NextResponse("Bad Request", { status: 400 });
    }
  }

  // 2. Rate limiting — rutas API, /login y Server Actions.
  // Las acciones de servidor son un POST a la URL de la página con la cabecera
  // `next-action` o como formulario `multipart/form-data` (Next las ejecuta sin
  // esa cabecera): sin esto quedaban fuera del límite. Llevan su propio cupo
  // (el de páginas, 300/min) para no gastar el de /api ni el de navegar.
  const isApiOrLogin =
    pathname.startsWith("/api") || pathname.startsWith("/login");
  const isServerAction =
    !isApiOrLogin &&
    request.method === "POST" &&
    (request.headers.has("next-action") ||
      !!request.headers.get("content-type")?.startsWith("multipart/form-data"));
  if (isApiOrLogin || isServerAction) {
    const limitKey = isServerAction ? `accion:${ip}` : ip;
    const limitPath = isServerAction ? "/" : pathname;
    let allowed = true;
    let retryAfterSeconds = 60;

    if (isRateLimitConfigured()) {
      // PRIMARIO: Redis (serverless-safe, persiste entre instancias)
      const result = await checkRateLimitRedis(limitKey, limitPath);
      if (result.degraded) {
        // Redis no respondió: NO se falla abierto. Límite en memoria de esta
        // instancia (login y /api/auth siguen con tope de 10 por minuto).
        allowed = _checkRateLimitLocal(limitKey, limitPath);
      } else {
        allowed = result.allowed;
        retryAfterSeconds = result.retryAfterSeconds;
      }
    } else {
      // FALLBACK: Map in-memory (desarrollo local)
      allowed = _checkRateLimitLocal(limitKey, limitPath);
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

  // 3. Archivos sensibles y sondas de explotación comunes
  const BLOCKED_PATHS = [
    "/.env",
    "/.git",
    "/.aws",
    "/.idea",
    "/.vscode",
    "/serviceAccountKey",
    "/firebase-adminsdk",
    "/wp-admin",
    "/wp-login",
    "/wp-includes",
    "/wp-content",
    "/xmlrpc.php",
    "/phpmyadmin",
    "/pma",
    "/phpinfo",
    "/.htaccess",
    "/web.config",
    "/actuator",
    "/swagger-ui",
    "/eval-stdin",
    "/dump.sql",
    "/backup.sql",
    "/database.sqlite",
    "/etc/passwd",
    "/etc/shadow",
    "/win.ini",
  ];
  const lowerPath = pathname.toLowerCase();
  if (BLOCKED_PATHS.some((p) => lowerPath.includes(p.toLowerCase())))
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

  // 5. Security Headers (Defensa en profundidad en Edge)
  res.headers.set("X-Request-ID", crypto.randomUUID());
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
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
