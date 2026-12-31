/**
 * POST /api/auth/verificar-correo — manda el correo «Confirma tu correo» con el
 * diseño de OBRA PRO (dic-2026).
 *
 * Antes el navegador llamaba `sendEmailVerification` y Firebase mandaba su
 * propio correo genérico. Ahora el enlace lo genera Firebase en el servidor
 * (`generateEmailVerificationLink`, de un solo uso) y el correo sale por el
 * transporte único, con la plantilla de la marca.
 *
 * Si nuestro correo no le llegaría a la persona (remitente de pruebas de Resend
 * o sin proveedor) o el envío falla, responde `usarFirebase: true` y el
 * navegador vuelve a pedirle el correo a Firebase: nadie se queda sin poder
 * verificar su cuenta por un problema de configuración.
 *
 * Requiere el ID token de la propia cuenta (`Authorization: Bearer …`). Solo se
 * envía a la dirección de esa cuenta, nunca a una que venga en la petición.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { esTokenDePortal } from "@/lib/auth/verifySession";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";
import { enviarPorResend, puedeEntregarATodos, remitente } from "@/lib/services/email/transporteResend";
import { correoVerificarCorreo } from "@/lib/services/email/correosCuenta";

export const runtime = "nodejs";

/** 3 correos cada 15 minutos por cuenta: es lo que necesita quien reenvía de buena fe. */
const LIMITE_POR_CUENTA = { maxRequests: 3, windowMs: 15 * 60_000 };

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`verificar-correo:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }

  let uid: string;
  try {
    const decoded = await verificarIdToken(header.slice(7).trim());
    // Las cuentas del Portal del Trabajador no verifican correo por aquí.
    if (esTokenDePortal(decoded)) {
      return NextResponse.json({ error: "Esta cuenta no usa verificación de correo." }, { status: 403 });
    }
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: "Sesión inválida o vencida." }, { status: 401 });
  }

  const rlCuenta = await checkRateLimit(`verificar-correo-uid:${uid}`, LIMITE_POR_CUENTA);
  if (!rlCuenta.allowed) {
    return NextResponse.json({ error: "Ya te enviamos varios correos. Espera unos minutos." }, { status: 429 });
  }

  try {
    const usuario = await adminAuth().getUser(uid);
    if (usuario.emailVerified) return NextResponse.json({ ok: true, yaVerificado: true });
    if (!usuario.email) {
      return NextResponse.json({ error: "La cuenta no tiene correo." }, { status: 400 });
    }
    if (!puedeEntregarATodos()) return NextResponse.json({ ok: true, usarFirebase: true });

    const enlace = await adminAuth().generateEmailVerificationLink(usuario.email);
    const correo = correoVerificarCorreo(enlace, usuario.displayName);
    const r = await enviarPorResend(
      { from: remitente(), to: usuario.email, subject: correo.asunto, html: correo.html, text: correo.texto },
      { etiqueta: "auth:verificar-correo", evento: "verificar_correo", destinatarioTipo: "usuario" },
    );
    return NextResponse.json(r.ok ? { ok: true } : { ok: true, usarFirebase: true });
  } catch (error) {
    console.error("[api/auth/verificar-correo] Error:", error);
    // Sin detalle al navegador; que lo intente Firebase.
    return NextResponse.json({ ok: true, usarFirebase: true });
  }
}
