/**
 * Correos de seguridad del Portal del Trabajador: aviso de bloqueo y enlace de
 * recuperación de clave. Van SIEMPRE a un correo real de la ficha (nunca al
 * sintético `rut@portal.obrapro.cl`, que no es un buzón).
 */
import { enviarEmail, type ResultadoEmail } from "@/lib/services/email/enviarEmail";
import { renderCorreo } from "./plantillaCorreo";

export async function enviarAvisoBloqueoPortal(
  destinatario: string,
  nombre: string,
): Promise<ResultadoEmail> {
  const html = renderCorreo({
    categoria: "Seguridad del Portal del Trabajador",
    tono: "aviso",
    saludo: `Hola, ${nombre}`,
    titulo: "Bloqueamos temporalmente tu acceso al portal",
    parrafos: [
      "Hubo varios intentos fallidos de entrar a tu Portal del Trabajador. Por seguridad, bloqueamos los intentos durante **15 minutos**.",
      "Si fuiste tú, espera ese tiempo e inténtalo de nuevo. Si no fuiste tú, cambia tu contraseña apenas puedas y avisa a Recursos Humanos.",
    ],
    nota: "Este mensaje es automático. Si no reconoces la actividad, avisa a Recursos Humanos.",
    preheader: "Por seguridad bloqueamos tu acceso por 15 minutos",
  }).html;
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
  const html = renderCorreo({
    categoria: "Seguridad del Portal del Trabajador",
    tono: "info",
    saludo: `Hola, ${nombre}`,
    titulo: "Restablece tu contraseña del portal",
    parrafos: ["Pediste restablecer tu contraseña del Portal del Trabajador. Pulsa el botón para elegir una nueva."],
    boton: { texto: "Restablecer mi contraseña", url: enlace },
    nota: "El enlace sirve una sola vez. Si no lo pediste tú, ignora este correo: tu contraseña no cambia. Si no reconoces la actividad, avisa a Recursos Humanos.",
    preheader: "Enlace de un solo uso para elegir tu nueva contraseña",
  }).html;
  return enviarEmail(
    destinatario,
    "Restablece tu contraseña del portal",
    html,
    "portal-recuperacion",
  );
}
