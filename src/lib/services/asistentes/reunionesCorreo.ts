/**
 * OBRAPRO CHILE — Envío del correo de seguimiento de una reunión (Resend).
 *
 * `/api/email/enviar` está retirado (respondía éxito sin enviar nada), así que,
 * como el resto de los correos reales del ERP este módulo envía por el transporte
 * único (`services/email/transporteResend.ts`). SOLO lo llama la ruta `.../correo/enviar`, y esa
 * ruta exige `confirmado: true` del usuario: el asistente nunca envía solo.
 *
 * Fail-loud: sin `RESEND_API_KEY` devuelve `ok:false` (la ruta lo informa); no
 * se finge un envío.
 */
import type { ResultadoEnvio } from "./reunionesService";
import { enviarPorResend, remitente } from "@/lib/services/email/transporteResend";
import { renderCorreo } from "@/lib/services/email/plantillaCorreo";

/**
 * Texto plano → correo con la plantilla única de OBRA PRO (dic-2026). La
 * plantilla escapa todo y respeta los saltos de línea; el cuerpo lo escribió
 * una persona, así que va alineado a la izquierda y sin titulares de aviso.
 */
export function htmlDesdeTexto(cuerpo: string, organizacion: string, asunto = "Seguimiento de reunión"): string {
  const parrafos = cuerpo.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  return renderCorreo({
    categoria: "Seguimiento de reunión",
    iconoCategoria: "documento",
    titulo: asunto,
    subtitulo: organizacion,
    parrafos,
    notaPie: `Lo envía ${organizacion}. Si tienes comentarios, respóndele directamente a quien te lo envió.`,
    preheader: `${organizacion} · seguimiento de reunión`,
  }).html;
}

export async function enviarCorreoReunion(p: {
  destinatarios: string[];
  asunto: string;
  cuerpo: string;
  organizacion: string;
}): Promise<ResultadoEnvio> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "PENDIENTE") {
    return { ok: false, error: "El envío de correos no está configurado en este entorno: no se envió nada." };
  }
  const resultado = await enviarPorResend(
    {
      from: remitente(),
      to: p.destinatarios,
      subject: p.asunto,
      html: htmlDesdeTexto(p.cuerpo, p.organizacion, p.asunto),
      text: p.cuerpo,
    },
    {
      etiqueta: "asistentes/reuniones:correo",
      evento: "acta_reunion",
      destinatarioTipo: "usuario",
    },
  );
  if (!resultado.ok) {
    return { ok: false, error: "El proveedor de correo rechazó el envío." };
  }
  return { ok: true, messageId: resultado.messageId };
}
