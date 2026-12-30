/**
 * POST /api/auth/no-fui-yo — lo que pasa al confirmar «No fui yo» desde el
 * correo «¿Fuiste tú?» (dic-2026). No requiere sesión: la llave es el enlace
 * firmado del correo (ver `enlaceSeguridad.ts`).
 *
 * Cuerpo: `{ token: string, accion: "proteger" | "avisar" }`.
 *
 *  - `proteger`: cierra todas las sesiones (`revokeRefreshTokens`), deja sin
 *    efecto la contraseña actual (se reemplaza por una aleatoria que nadie
 *    conoce, así quien entró con ella ya no puede volver) y manda el correo
 *    para elegir una nueva. Avisa también al administrador de la organización.
 *    Las cuentas que solo entran con Google no tienen contraseña en ObraPro:
 *    se cierran sus sesiones y se les indica revisar su cuenta de Google.
 *  - `avisar`: solo avisa al administrador (campana y correo), sin tocar la cuenta.
 *
 * Cada acción ocurre una sola vez por aviso: «proteger» reserva el aviso en una
 * transacción ANTES de tocar la cuenta (y lo libera si falla); repetir el clic
 * o reusar el enlace responde lo mismo sin repetir nada.
 * Ningún error interno llega al navegador.
 */
import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { verificarTokenSeguridad } from "@/lib/auth/enlaceSeguridad";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";
import { seguridadCuentaRepository, type AvisoInicioSesion } from "@/lib/repositories/SeguridadCuentaRepository";
import { enviarPorResend, puedeEntregarATodos, remitente } from "@/lib/services/email/transporteResend";
import { correoRestablecerContrasena } from "@/lib/services/email/correosCuenta";
import { avisarAdministradoresAccesoNoReconocido } from "@/lib/services/avisoAccesoNoReconocido";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

const ENLACE_INVALIDO = "Este enlace ya no es válido. Si sigues viendo algo raro en tu cuenta, inicia sesión y revisa tu seguridad, o pide ayuda al administrador de tu empresa.";

function invalido(status = 400) {
  return NextResponse.json({ error: ENLACE_INVALIDO }, { status });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`no-fui-yo:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
  }

  // Solo desde la propia página: JSON y, si el navegador manda Origin, el mismo sitio.
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return invalido(415);
  }
  const origen = request.headers.get("origin");
  if (origen) {
    let mismoSitio = false;
    try {
      mismoSitio = new URL(origen).host === (request.headers.get("host") ?? request.nextUrl.host);
    } catch {
      mismoSitio = false;
    }
    if (!mismoSitio) return invalido(403);
  }

  let cuerpo: { token?: unknown; accion?: unknown };
  try {
    cuerpo = (await request.json()) as typeof cuerpo;
  } catch {
    return invalido();
  }
  const accion = cuerpo.accion === "avisar" ? "avisar" : cuerpo.accion === "proteger" ? "proteger" : null;
  if (!accion) return invalido();

  const verificado = verificarTokenSeguridad(cuerpo.token);
  if (!verificado.ok) return invalido(verificado.motivo === "vencido" ? 410 : 400);
  const { uid, avisoId } = verificado.datos;

  let aviso: AvisoInicioSesion | null;
  try {
    aviso = await seguridadCuentaRepository.obtenerAviso(avisoId);
  } catch (error) {
    console.error("[api/auth/no-fui-yo] No se pudo leer el aviso:", error);
    return NextResponse.json({ error: "No pudimos completar la acción. Intenta de nuevo en unos minutos." }, { status: 503 });
  }
  if (!aviso || aviso.uid !== uid) return invalido(404);

  const ahora = new Date().toISOString();

  if (accion === "avisar") {
    try {
      const marcado = await seguridadCuentaRepository.marcarAdminAvisado(avisoId, ahora);
      if (!marcado) return NextResponse.json({ ok: true, accion, yaAvisado: true });
      const avisado = await avisarAdministradoresAccesoNoReconocido({ avisoId, aviso, protegida: false });
      return NextResponse.json({ ok: true, accion, avisado });
    } catch (error) {
      console.error("[api/auth/no-fui-yo] No se pudo avisar al administrador:", error);
      return NextResponse.json({ error: "No pudimos avisar al administrador. Intenta de nuevo en unos minutos." }, { status: 503 });
    }
  }

  // ── proteger ───────────────────────────────────────────────────────────────
  // Primero se reserva el aviso (transacción): un doble clic o un enlace
  // reenviado no vuelven a cerrar sesiones ni a reemplazar la contraseña nueva.
  let reserva: "reservado" | "ya_protegido" | "en_curso";
  try {
    reserva = await seguridadCuentaRepository.reservarProteccion(avisoId, new Date());
  } catch (error) {
    console.error("[api/auth/no-fui-yo] No se pudo reservar el aviso:", error);
    return NextResponse.json({ error: "No pudimos proteger tu cuenta. Intenta de nuevo en unos minutos." }, { status: 503 });
  }
  if (reserva === "ya_protegido") return NextResponse.json({ ok: true, accion, yaProtegida: true });
  if (reserva === "en_curso") return NextResponse.json({ ok: true, accion, enCurso: true });

  let conContrasena = false;
  let conGoogle = false;
  let email: string | null = aviso.email;
  try {
    await adminAuth().revokeRefreshTokens(uid);
    const usuario = await adminAuth().getUser(uid);
    email = usuario.email ?? email;
    conContrasena = usuario.providerData.some((p) => p.providerId === "password");
    conGoogle = usuario.providerData.some((p) => p.providerId === "google.com");
    // Sin correo no habría cómo elegir una contraseña nueva: en ese caso solo
    // se cierran las sesiones (las cuentas con contraseña siempre tienen correo).
    if (conContrasena && email) {
      // Nadie conoce esta contraseña: quien entró con la anterior ya no puede volver.
      await adminAuth().updateUser(uid, { password: randomBytes(24).toString("base64url") });
    }
  } catch (error) {
    console.error("[api/auth/no-fui-yo] No se pudo proteger la cuenta:", error);
    await seguridadCuentaRepository.liberarProteccion(avisoId).catch(() => undefined);
    return NextResponse.json({ error: "No pudimos proteger tu cuenta. Intenta de nuevo en unos minutos." }, { status: 503 });
  }

  await seguridadCuentaRepository.confirmarProteccion(avisoId, ahora).catch((error) => {
    // La cuenta ya quedó protegida; la reserva vence sola en 10 minutos.
    console.error("[api/auth/no-fui-yo] No se pudo confirmar el aviso:", error);
  });

  // Correo para elegir contraseña nueva.
  let restablecer: "enviado" | "firebase" | "no_aplica" = "no_aplica";
  if (conContrasena && email) {
    restablecer = "firebase";
    if (puedeEntregarATodos()) {
      try {
        const enlace = await adminAuth().generatePasswordResetLink(email);
        const correo = correoRestablecerContrasena(enlace, origenPublicoApp(), "proteccion");
        const r = await enviarPorResend(
          { from: remitente(process.env.RESEND_FROM_SEGURIDAD), to: email, subject: correo.asunto, html: correo.html, text: correo.texto },
          {
            etiqueta: "auth:no-fui-yo",
            evento: "restablecer_contrasena_proteccion",
            destinatarioTipo: "usuario",
            organizationId: aviso.organizationId,
            entidadRef: `avisos_inicio_sesion/${avisoId}`,
            claveIdempotencia: `no-fui-yo/${avisoId}`,
          },
        );
        if (r.ok) restablecer = "enviado";
      } catch (error) {
        console.error("[api/auth/no-fui-yo] No se pudo enviar el correo de contraseña:", error);
      }
    }
  }

  const adminAvisado = await avisarAdministradoresAccesoNoReconocido({ avisoId, aviso, protegida: true }).catch(() => false);
  if (aviso.organizationId) {
    await registrarAuditoria({
      organizationId: aviso.organizationId,
      entidad: "sesion",
      entidadId: uid,
      accion: "sesiones_revocadas",
      realizadoPor: uid,
      motivo: "El usuario no reconoció un inicio de sesión (correo «¿Fuiste tú?»): se cerraron sus sesiones.",
      ipCliente: ip,
    }).catch(() => undefined);
  }

  return NextResponse.json({
    ok: true,
    accion,
    restablecer,
    conGoogle,
    adminAvisado,
    // Solo cuando el navegador debe pedirle el correo a Firebase: quien tiene el
    // enlace firmado ya recibió un correo en esa dirección.
    ...(restablecer === "firebase" && email ? { email } : {}),
  });
}
