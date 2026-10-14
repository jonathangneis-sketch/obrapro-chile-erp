/**
 * OBRAPRO CHILE — Envío del correo de seguimiento de una reunión (Resend).
 *
 * `/api/email/enviar` está retirado (respondía éxito sin enviar nada), así que,
 * como el resto de los correos reales del ERP (`services/email/*`), este módulo
 * habla directo con Resend. SOLO lo llama la ruta `.../correo/enviar`, y esa
 * ruta exige `confirmado: true` del usuario: el asistente nunca envía solo.
 *
 * Fail-loud: sin `RESEND_API_KEY` devuelve `ok:false` (la ruta lo informa); no
 * se finge un envío.
 */
import type { ResultadoEnvio } from "./reunionesService";

function esc(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Texto plano → HTML mínimo y seguro (escapa todo; respeta saltos de línea). */
export function htmlDesdeTexto(cuerpo: string, organizacion: string): string {
  const parrafos = cuerpo
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#0A0A0A;white-space:pre-line;">${esc(p)}</p>`)
    .join("");
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8" /><title>Seguimiento de reunión</title></head>
<body style="margin:0;padding:24px;background:#F4F4F0;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:620px;margin:0 auto;background:#FFFFFF;border-top:4px solid #F97316;padding:28px;">
${parrafos}
<p style="margin:22px 0 0;padding-top:12px;border-top:1px solid #DCDCD5;font-size:11px;color:#55554F;">${esc(organizacion)} · Enviado desde ObraPro</p>
</div></body></html>`;
}

export async function enviarCorreoReunion(p: {
  destinatarios: string[];
  asunto: string;
  cuerpo: string;
  organizacion: string;
}): Promise<ResultadoEnvio> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL ?? "ObraPro <no-reply@obrapro.cl>";
  if (!apiKey || apiKey === "PENDIENTE") {
    return { ok: false, error: "El envío de correos no está configurado en este entorno: no se envió nada." };
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: p.destinatarios,
      subject: p.asunto,
      html: htmlDesdeTexto(p.cuerpo, p.organizacion),
      text: p.cuerpo,
    });
    if (error) {
      console.error("[asistentes/reuniones:correo] Error Resend:", error);
      return { ok: false, error: "El proveedor de correo rechazó el envío." };
    }
    return { ok: true, messageId: data?.id };
  } catch (err) {
    console.error("[asistentes/reuniones:correo] Excepción al enviar:", err);
    return { ok: false, error: "No se pudo enviar el correo." };
  }
}
