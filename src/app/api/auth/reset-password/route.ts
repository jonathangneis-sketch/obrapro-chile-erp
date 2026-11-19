import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { enviarPorResend, remitente } from "@/lib/services/email/transporteResend";
import { validateEmail } from "@/lib/security";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

/**
 * ¿Hay clave real de Resend? Se comprueba POR PETICIÓN, antes de generar el enlace.
 *
 * Antes era `new Resend(process.env.RESEND_API_KEY || "re_123456789_dummy_for_build")`
 * a nivel de módulo. La clave falsa estaba ahí para que el build no reventara,
 * pero tenía un costo en operación: si `RESEND_API_KEY` faltaba en el entorno,
 * el envío salía igual con una credencial inventada, Resend respondía 401, y
 * en los logs quedaba un error de autenticación de Resend — que parece un
 * problema del proveedor cuando en realidad es una variable sin configurar.
 *
 * Ahora la ausencia de clave se detecta antes de intentar nada y se registra
 * como lo que es: un error de configuración de ESTE despliegue.
 */
function hayClaveResend(): boolean {
  const apiKey = process.env.RESEND_API_KEY;
  return Boolean(apiKey) && apiKey !== "PENDIENTE";
}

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

  if (!hayClaveResend()) {
    // No se genera el enlace siquiera: sin forma de enviarlo, hacerlo solo
    // dejaría un token de recuperación válido flotando sin destinatario.
    console.error(
      "[Reset Password API] RESEND_API_KEY no está configurada en este entorno: " +
        "la recuperación de contraseña está inoperativa hasta que se configure.",
    );
    return NextResponse.json(
      { error: "No se pudo procesar la solicitud. Intenta más tarde." },
      { status: 500 },
    );
  }

  try {
    const link = await adminAuth().generatePasswordResetLink(cleanEmail);

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9f9f9; padding: 40px 0; color: #333;">
        <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.05); border: 1px solid #eaeaea;">
          <div style="background-color: #000000; padding: 24px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">
              OBRA<span style="color: #FF6B00;">PRO</span>
            </h1>
          </div>

          <div style="padding: 32px 32px 40px;">
            <h2 style="font-size: 20px; font-weight: 600; margin-top: 0; margin-bottom: 16px; color: #111;">
              Restablece tu contraseña
            </h2>
            <p style="font-size: 15px; line-height: 24px; color: #555; margin-bottom: 24px;">
              Hola,<br><br>
              Hemos recibido una solicitud para restablecer la contraseña de tu cuenta en ObraPro.
              Si no fuiste tú, puedes ignorar este correo de forma segura.
            </p>

            <div style="text-align: center; margin: 32px 0;">
              <a href="${link}" style="display: inline-block; background-color: #FF6B00; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
                Restablecer Contraseña
              </a>
            </div>

            <p style="font-size: 13px; line-height: 20px; color: #888;">
              Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
              <a href="${link}" style="color: #FF6B00; word-break: break-all;">${link}</a>
            </p>
          </div>

          <div style="background-color: #fafafa; padding: 24px; text-align: center; border-top: 1px solid #eaeaea;">
            <p style="font-size: 12px; color: #999; margin: 0;">
              Este es un correo generado automáticamente. Protegido bajo Ley N° 21.719.<br>
              &copy; ${new Date().getFullYear()} ObraPro SpA. Todos los derechos reservados.
            </p>
          </div>
        </div>
      </div>
    `;

    // El resultado NO cambia la respuesta: contestar 500 solo cuando el envío
    // falla delataría qué correos tienen cuenta (es justo lo que esta ruta
    // evita). Que un correo no salió se sabe por la bitácora
    // `correos_salientes` y por el aviso a `ALERTAS_EMAIL` del transporte.
    await enviarPorResend(
      {
        from: remitente(),
        to: cleanEmail,
        subject: "Restablece tu contraseña en ObraPro",
        html: htmlContent,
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
