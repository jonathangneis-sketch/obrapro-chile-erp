/**
 * Email de invitación a organización — ObraPro Chile
 * Proveedor: Resend (https://resend.com)
 *
 * Flujo:
 *  1. /api/org/invite llama sendEmailInvitacion() después de crear el doc en Firestore
 *  2. Si RESEND_API_KEY no está configurada (PENDIENTE), loguea el link y retorna ok: false
 *     — el flujo de invitación sigue funcionando, el link se muestra en la UI igual.
 *  3. Si falla el envío de email, NO rompe la respuesta (el invId y token igual se devuelven).
 */

import { formatFechaConOpciones } from "@/lib/formato";
import { enviarPorResend, remitente } from "./transporteResend";
import { renderCorreo, type CorreoRenderizado } from "./plantillaCorreo";

interface InvitacionEmailParams {
  destinatario: string; // email del invitado
  organizacionNombre: string;
  link: string; // https://…/unirse?token=UUID (absoluto: lo arma el servidor)
  expiresAt: string; // ISO string
  /**
   * Correo de quien invita (30-dic-2026): va como dirección de respuesta, para
   * que una duda del invitado le llegue a esa persona y no a un buzón sin
   * dueño. Sin él se usa `CORREO_RESPONDER_A` (ver `direccionRespuesta`).
   */
  responderA?: string;
}

interface EmailResult {
  ok: boolean;
  error?: string;
  messageId?: string;
}

/**
 * Arma el correo de invitación con la plantilla única de OBRA PRO (dic-2026;
 * antes era un HTML propio, azul, distinto del resto de los correos).
 *
 * El nombre de la organización y el correo del invitado los escribe una
 * persona: la plantilla los escapa. El enlace lo arma el servidor.
 */
export function correoInvitacion({ destinatario, organizacionNombre, link, expiresAt }: InvitacionEmailParams): CorreoRenderizado {
  const fechaExp = formatFechaConOpciones(new Date(expiresAt), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return renderCorreo({
    categoria: "Invitación de equipo",
    iconoCategoria: "equipo",
    tono: "info",
    titulo: "Te invitaron a colaborar",
    subtitulo: `en **${organizacionNombre}**`,
    parrafos: [
      `Acepta la invitación para unirte al espacio de trabajo de tu empresa en OBRA PRO. El enlace es válido hasta el **${fechaExp}**.`,
    ],
    parrafosCentrados: true,
    boton: { texto: "Aceptar invitación", url: link },
    alerta: { texto: "Si no esperabas esta invitación, puedes ignorar este correo.", tono: "info" },
    nota: `Si el botón no funciona, copia y pega este enlace en tu navegador: ${link}`,
    destinatario,
    preheader: `${organizacionNombre} te invitó a OBRA PRO`,
  });
}

/**
 * Envía el email de invitación vía Resend.
 * Si RESEND_API_KEY no está configurada o falla, retorna ok:false sin lanzar excepción.
 */
export async function sendEmailInvitacion(
  params: InvitacionEmailParams,
): Promise<EmailResult> {
  const correo = correoInvitacion(params);
  const resultado = await enviarPorResend(
    {
      from: remitente(undefined, "OBRA PRO <invitaciones@obrapro.cl>"),
      to: params.destinatario,
      subject: `Te invitaron a ${params.organizacionNombre} en OBRA PRO`,
      html: correo.html,
      text: correo.texto,
      ...(params.responderA ? { replyTo: params.responderA } : {}),
    },
    {
      etiqueta: "email",
      evento: "invitacion_equipo",
      destinatarioTipo: "usuario",
    },
  );

  if (!resultado.ok) {
    // El flujo de invitación sigue: el enlace se muestra en la pantalla igual.
    // NO se escribe el enlace en el log: lleva el token de un solo uso.
    console.warn("[email] invitación generada pero no enviada por correo (el enlace se entrega desde la pantalla).");
    return { ok: false, error: resultado.error };
  }
  return { ok: true, messageId: resultado.messageId };
}
