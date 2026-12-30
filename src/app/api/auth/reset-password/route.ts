import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { enviarPorResend, puedeEntregarATodos, remitente } from "@/lib/services/email/transporteResend";
import { correoRestablecerContrasena } from "@/lib/services/email/correosCuenta";
import { validateEmail } from "@/lib/security";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

/**
 * Tope de solicitudes por correo: 3 cada 15 minutos. Es más estricto que el de
 * IP (10/min) a propósito: lo que se protege es el buzón de una persona, y
 * quien pide su enlace legítimamente no necesita más de un par de reintentos.
 */
const LIMITE_POR_CORREO = { maxRequests: 3, windowMs: 15 * 60_000 };

/**
 * SEGURIDAD — Prevención de enumeración de cuentas:
 * Esta ruta SIEMPRE responde { success: true } al cliente, exista o no el
 * correo. Si generatePasswordResetLink() falla porque el usuario no existe
 * (auth/user-not-found), lo tratamos como éxito silencioso — el correo
 * simplemente no se envía. Un atacante que pruebe correos al azar contra este
 * endpoint no puede distinguir "cuenta existente" de "cuenta inexistente" ni
 * por el mensaje ni por el status code. Solo fallamos duro ante errores de
 * infraestructura genuinos (Resend caído, credenciales mal configuradas).
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`reset-password:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos." },
      { status: 429 },
    );
  }

  let email: unknown;
  try {
    const body = await request.json();
    email = body?.email;
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 });
  }

  if (typeof email !== "string" || !validateEmail(email)) {
    return NextResponse.json(
      { error: "Ingresa un correo electrónico válido." },
      { status: 400 },
    );
  }
  const cleanEmail = email.trim().toLowerCase();

  // Segunda cubeta: por CORREO normalizado. El límite por IP no frena a quien
  // rota IPs para llenarle el buzón a un tercero (mail-bombing). Se cuenta ANTES
  // de tocar Auth y sin importar si la cuenta existe, así que el 429 es idéntico
  // para un correo registrado y para uno que no: no revela nada de la cuenta.
  const rlCorreo = await checkRateLimit(
    `reset-password-email:${cleanEmail}`,
    LIMITE_POR_CORREO,
  );
  if (!rlCorreo.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos." },
      { status: 429 },
    );
  }

  /**
   * ¿Nuestro correo le puede llegar a esta persona? Con el remitente de pruebas
   * de Resend (o sin clave) solo le llega al dueño de la cuenta de Resend: el
   * resto de los usuarios se quedaba sin recuperar su contraseña. En ese caso
   * no se genera ningún enlace y el navegador le pide el correo a Firebase,
   * que sí entrega a todos (con su propio diseño). La respuesta es la misma
   * exista o no la cuenta, así que no revela nada.
   */
  if (!puedeEntregarATodos()) {
    return NextResponse.json({ success: true, usarFirebase: true });
  }

  try {
    const link = await adminAuth().generatePasswordResetLink(cleanEmail);

    const correo = correoRestablecerContrasena(link);

    // El resultado NO cambia la respuesta: contestar 500 solo cuando el envío
    // falla delataría qué correos tienen cuenta (es justo lo que esta ruta
    // evita). Que un correo no salió se sabe por la bitácora
    // `correos_salientes` y por el aviso a `ALERTAS_EMAIL` del transporte.
    await enviarPorResend(
      {
        from: remitente(),
        to: cleanEmail,
        subject: correo.asunto,
        html: correo.html,
        text: correo.texto,
      },
      {
        etiqueta: "auth:reset-password",
        evento: "restablecer_contrasena",
        destinatarioTipo: "usuario",
      },
    );

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code ?? "";
    if (code === "auth/user-not-found") {
      // No revelar que el correo no existe — éxito silencioso.
      return NextResponse.json({ success: true });
    }
    // Error genuino de infraestructura: lo registramos server-side pero
    // devolvemos un mensaje genérico, nunca error.message crudo.
    console.error("[Reset Password API] Error:", error);
    return NextResponse.json(
      { error: "No se pudo procesar la solicitud. Intenta más tarde." },
      { status: 500 },
    );
  }
}
