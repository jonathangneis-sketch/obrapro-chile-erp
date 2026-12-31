import { after, NextRequest, NextResponse } from "next/server";
import { verificarTokenEdge, esTokenDePortal } from "@/lib/auth/verifySession";
import { adminAuth } from "@/lib/firebaseAdmin";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  COOKIE_DISPOSITIVO,
  FORMATO_DISPOSITIVO,
  nuevoIdDispositivo,
  registrarAccesoPanel,
} from "@/lib/services/accesoPanelService";
import { ubicacionAproximada } from "@/lib/auth/registroAccesos";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

// adminAuth necesita el runtime de Node.js (no Edge).
export const runtime = "nodejs";

const IS_PRODUCTION = process.env.NODE_ENV === "production";

/**
 * POST /api/auth/session
 * Recibe el Firebase ID Token real, lo verifica con la JWKS de Google
 * y lo guarda en una cookie __session HttpOnly.
 * Body: { idToken: string }
 */
export async function POST(request: NextRequest) {
  // Protección brute-force: 10 intentos/min por IP
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`auth:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera un momento." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.resetInMs / 1000)) },
      },
    );
  }

  try {
    const body = (await request.json()) as { idToken?: unknown };
    const { idToken } = body;

    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json({ error: "Token requerido" }, { status: 400 });
    }

    /**
     * Esta cookie es la llave de `/dashboard` (ver el guard en `proxy.ts`).
     * Antes se emitía para CUALQUIER token válido del proyecto Firebase, y las
     * cuentas del Portal del Trabajador viven en ese mismo proyecto: un
     * trabajador podía tomar su propio token desde la consola del navegador,
     * pedir esta cookie y entrar al panel del empleador.
     *
     * La cookie del ERP es solo para identidades del ERP. El portal tiene su
     * propia sesión, en una instancia de Firebase aparte
     * (`lib/firebasePortal.ts`), y no necesita esta cookie para nada.
     */
    const claims = await verificarTokenEdge(idToken);
    if (!claims) {
      return NextResponse.json({ error: "Token inválido" }, { status: 401 });
    }
    if (esTokenDePortal(claims)) {
      return NextResponse.json(
        {
          error:
            "Esta sesión pertenece al Portal del Trabajador. Ingresa en /portal.",
        },
        { status: 403 },
      );
    }

    // Una sesión anónima (marcaje por QR) no abre el panel.
    const invitado = denyIfAnonimo(claims);
    if (invitado) return invitado;

    const response = NextResponse.json({ ok: true });
    response.cookies.set("__session", idToken, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: "strict",
      maxAge: 60 * 60, // 1 hora
      path: "/",
    });

    /**
     * Marca legible por el cliente (NO concede acceso: el proxy solo valida
     * `__session`). Sirve para que /login compruebe que la cookie HttpOnly ya
     * existe antes de navegar al panel y no entre en un bucle de redirección
     * cuando la petición de sesión falla o llega tarde.
     */
    response.cookies.set("session_active", "1", {
      httpOnly: false,
      secure: IS_PRODUCTION,
      sameSite: "strict",
      maxAge: 60 * 60,
      path: "/",
    });

    /**
     * Registro de accesos al panel y aviso «¿Fuiste tú?». Este es el punto
     * exacto en que un login se completa (y también por donde pasa cada
     * renovación del token, que el servicio reconoce por el `auth_time`). Si
     * el navegador es nuevo para esta cuenta, `registrarAccesoPanel` manda un
     * único correo de aviso. No es fatal: si el registro o el aviso fallan, el
     * login sigue.
     */
    const c = claims as {
      sub?: string;
      email?: unknown;
      email_verified?: unknown;
      auth_time?: unknown;
      organizationId?: unknown;
      firebase?: { sign_in_provider?: unknown };
    };

    // Identificador del navegador: así un equipo ya visto no vuelve a avisar.
    // Se decide aquí (no después) porque la cookie va en esta respuesta.
    // HttpOnly (el navegador no lo lee) y solo para este sitio.
    const cookieDispositivo = request.cookies.get(COOKIE_DISPOSITIVO)?.value ?? "";
    const dispositivoId = FORMATO_DISPOSITIVO.test(cookieDispositivo) ? cookieDispositivo : nuevoIdDispositivo();
    response.cookies.set(COOKIE_DISPOSITIVO, dispositivoId, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });

    const datosAcceso = {
      uid: c.sub ?? "",
      email: typeof c.email === "string" ? c.email : null,
      emailVerificado: c.email_verified === true,
      ip,
      userAgent: request.headers.get("user-agent"),
      proveedor: typeof c.firebase?.sign_in_provider === "string" ? c.firebase.sign_in_provider : null,
      authTime: typeof c.auth_time === "number" ? c.auth_time : null,
      organizationId: typeof c.organizationId === "string" ? c.organizationId : null,
      dispositivoId,
      // Las cabeceras x-vercel-ip-* solo son confiables cuando las pone Vercel.
      ubicacion: process.env.VERCEL ? ubicacionAproximada(request.headers) : null,
    };
    const registrar = () =>
      registrarAccesoPanel(datosAcceso).then(
        () => undefined,
        () => undefined,
      );
    // El registro y el aviso corren DESPUÉS de responder: el inicio de sesión
    // no espera a Firestore ni al correo. Fuera de una petición de Next
    // (pruebas), `after` no existe y se espera aquí mismo.
    try {
      after(registrar);
    } catch {
      await registrar();
    }

    return response;
  } catch {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

/**
 * DELETE /api/auth/session
 * Borra todas las cookies de sesión reconocidas por el proxy de autenticación.
 * Requiere que exista la cookie __session para evitar logout-CSRF masivo.
 *
 * Revocación de tokens (añadida 2026-10-21):
 * Borrar la cookie invalida la sesión del cliente, pero el ID token en sí sigue
 * siendo válido hasta su expiración (~1 h) si alguien lo capturó antes.
 * Ahora se intenta `revokeRefreshTokens` para que ningún refresh token anterior
 * pueda obtener nuevos ID tokens. El fallo de la revocación no bloquea el logout.
 */
export async function DELETE(request: NextRequest) {
  // Rate limiting — logout forzado masivo como vector DoS.
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`logout:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos." },
      { status: 429 },
    );
  }

  // Verificar que hay una sesión activa antes de borrar.
  const sessionCookie =
    request.cookies.get("__session") ??
    request.cookies.get("session_active") ??
    request.cookies.get("guest_session") ??
    request.cookies.get("local_user_session");
  if (!sessionCookie) {
    return NextResponse.json({ ok: true }); // No hay sesión — silencioso.
  }

  // Intentar revocar los refresh tokens de Firebase para que un ID token
  // capturado no pueda renovarse tras el logout. Se usa best-effort: si el
  // token no es un idToken válido (ya expiró, es una cookie de sesión legada)
  // simplemente ignoramos el error y continuamos borrando las cookies.
  if (sessionCookie.name === "__session" && sessionCookie.value) {
    try {
      const decoded = await adminAuth().verifyIdToken(
        sessionCookie.value,
        false,
      );
      await adminAuth().revokeRefreshTokens(decoded.uid);
    } catch {
      // Token inválido, expirado o de portal — no bloqueamos el logout.
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete("__session");
  response.cookies.delete("session_active");
  response.cookies.delete("guest_session");
  response.cookies.delete("local_user_session");
  return response;
}
