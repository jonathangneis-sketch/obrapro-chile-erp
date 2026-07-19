import { NextRequest, NextResponse } from "next/server";
import { verifyFirebaseToken } from "@/lib/auth/verifySession";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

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

    const isValid = await verifyFirebaseToken(idToken);
    if (!isValid) {
      return NextResponse.json({ error: "Token inválido" }, { status: 401 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set("__session", idToken, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: "strict",
      maxAge: 60 * 60, // 1 hora
      path: "/",
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

/**
 * DELETE /api/auth/session
 * Borra todas las cookies de sesión reconocidas por el proxy de autenticación.
 * Requiere que exista la cookie __session para evitar logout-CSRF masivo.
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
  const session =
    request.cookies.get("__session") ??
    request.cookies.get("session_active") ??
    request.cookies.get("guest_session") ??
    request.cookies.get("local_user_session");
  if (!session) {
    return NextResponse.json({ ok: true }); // No hay sesión — silencioso.
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete("__session");
  response.cookies.delete("session_active");
  response.cookies.delete("guest_session");
  response.cookies.delete("local_user_session");
  return response;
}
