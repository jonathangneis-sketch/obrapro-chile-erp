/**
 * Correos de seguridad del Portal del Trabajador: aviso de bloqueo y enlace de
 * recuperación de clave. Van SIEMPRE a un correo real de la ficha (nunca al
 * sintético `rut@portal.obrapro.cl`, que no es un buzón).
 */
import { enviarEmail, type ResultadoEmail } from "@/lib/services/email/enviarEmail";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function plantilla(titulo: string, cuerpoHtml: string): string {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#F4F4F0;font-family:Arial,Helvetica,sans-serif;color:#050505">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d9d9d4">
<tr><td style="padding:20px 24px;border-bottom:2px solid #050505;font-weight:700;font-size:16px">ObraPro</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:18px">${esc(titulo)}</h1>${cuerpoHtml}</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #d9d9d4;font-size:12px;color:#5c5c58">Este mensaje es automático. Si no reconoces la actividad, avisa a Recursos Humanos de tu empresa.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function enviarAvisoBloqueoPortal(
  destinatario: string,
  nombre: string,
): Promise<ResultadoEmail> {
  const html = plantilla(
    "Bloqueamos temporalmente tu acceso al portal",
    `<p style="font-size:14px;line-height:1.5">Hola ${esc(nombre)}, hubo varios intentos fallidos de entrar a tu Portal del Trabajador. Por seguridad, bloqueamos los intentos durante 15 minutos.</p>
<p style="font-size:14px;line-height:1.5">Si fuiste tú, espera ese tiempo e inténtalo de nuevo. Si no fuiste tú, cambia tu contraseña apenas puedas y avisa a Recursos Humanos.</p>`,
  );
  return enviarEmail(
    destinatario,
    "Bloqueamos temporalmente tu acceso al portal",
    html,
    "portal-bloqueo",
  );
}

export async function enviarEnlaceRecuperacionPortal(
  destinatario: string,
  nombre: string,
  enlace: string,
): Promise<ResultadoEmail> {
  const html = plantilla(
    "Restablece tu contraseña del portal",
    `<p style="font-size:14px;line-height:1.5">Hola ${esc(nombre)}, pediste restablecer tu contraseña del Portal del Trabajador.</p>
<p style="margin:20px 0"><a href="${esc(enlace)}" style="background:#050505;color:#ffffff;padding:12px 20px;text-decoration:none;font-weight:700;font-size:14px;display:inline-block">Crear contraseña nueva</a></p>
<p style="font-size:13px;line-height:1.5;color:#5c5c58">El enlace sirve una sola vez. Si no lo pediste tú, ignora este correo: tu contraseña no cambia.</p>`,
  );
  return enviarEmail(
    destinatario,
    "Restablece tu contraseña del portal",
    html,
    "portal-recuperacion",
  );
}
