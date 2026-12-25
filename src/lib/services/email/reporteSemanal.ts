/**
 * OBRAPRO CHILE — Correo del Reporte del domingo.
 *
 * ── Cuándo sale (y cuándo NO) ───────────────────────────────────────────────
 * Este módulo solo ENVÍA; nunca decide enviar. Las dos únicas puertas son:
 *   1. el botón "Enviar" de una persona sobre un reporte revisado, con el envío
 *      habilitado en la configuración de la obra; y
 *   2. el cron, solo si una persona dejó guardado `envioAutomatico` (y
 *      `envioHabilitado`) en esa configuración. Desactivado por defecto.
 * Ver `reporteSemanalService.ts` y `documento.ts` (`cronPuedeEnviar`).
 *
 * ── Qué lleva ───────────────────────────────────────────────────────────────
 * Resumen, puntos de atención y las cifras principales, más un enlace al reporte
 * dentro de la aplicación. No adjunta el PDF ni incluye enlaces de fotos: el
 * detalle y los archivos exigen iniciar sesión. Si lo redactó el asistente, el
 * correo lo dice; si es un borrador sin revisar, también.
 *
 * Sin RESEND_API_KEY devuelve `ok:false` (no finge un envío).
 */
import type { CorreoReporte, PuertoCorreo } from "@/lib/domain/asistentes/reporteSemanal";
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";
import { enviarPorResend, remitente } from "./transporteResend";

const AVISO_IA_CORREO = "Resumen redactado con ayuda de IA sobre cifras calculadas por el sistema; revísalo antes de tomar decisiones.";
const AVISO_SIN_RESUMEN = "Resumen automático no disponible esta semana: el texto se armó solo con las cifras calculadas por el sistema, sin redacción del asistente.";
const AVISO_BORRADOR = "Borrador generado automáticamente: aún no fue revisado por una persona.";

export function construirHtmlReporte(c: CorreoReporte): string {
  const filas = c.cifras
    .map(
      (f) =>
        `<tr><td style="padding:7px 0;border-bottom:1px solid #DCDCD5;font-family:Consolas,monospace;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#55554F;">${esc(f.etiqueta)}</td>` +
        `<td style="padding:7px 0;border-bottom:1px solid #DCDCD5;font-family:Consolas,monospace;font-size:13px;font-weight:700;text-align:right;color:#0A0A0A;">${esc(f.valor)}</td></tr>`,
    )
    .join("");
  const puntos = c.puntosAtencion.length
    ? `<p style="margin:18px 0 6px;font-family:Consolas,monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#55554F;">Puntos de atención</p><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.55;color:#0A0A0A;">${c.puntosAtencion.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`
    : "";
  const avisos = [c.borradorSinRevisar ? AVISO_BORRADOR : null, c.conIA ? AVISO_IA_CORREO : null, c.resumenAutomaticoNoDisponible ? AVISO_SIN_RESUMEN : null]
    .filter((x): x is string => x !== null)
    .map((a) => `<p style="margin:14px 0 0;padding:8px 10px;border-left:3px solid #F97316;background:#FFF4EC;font-size:12px;line-height:1.5;color:#0A0A0A;">${esc(a)}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(c.asunto)}</title></head>
<body style="margin:0;padding:0;background:#F4F4F0;font-family:Arial,Helvetica,sans-serif;color:#0A0A0A;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F0;padding:28px 12px;"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #0A0A0A;">
  <tr><td style="background:#0A0A0A;padding:18px 24px;"><span style="font-size:18px;font-weight:700;color:#FFFFFF;">ObraPro</span><span style="font-size:11px;color:#C9C9C2;margin-left:8px;">Reporte del domingo</span></td></tr>
  <tr><td style="padding:24px;">
    <p style="margin:0 0 4px;font-family:Consolas,monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#55554F;">${esc(c.organizacionNombre)} · ${esc(c.semanaEtiqueta)}</p>
    <h1 style="margin:0 0 16px;font-size:20px;line-height:1.25;">${esc(c.obraNombre)}</h1>
    <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-line;">${esc(c.texto)}</p>
    ${puntos}
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;">${filas}</table>
    ${avisos}
    <table cellpadding="0" cellspacing="0" style="margin-top:22px;"><tr><td style="background:#0A0A0A;"><a href="${esc(c.enlace)}" style="display:inline-block;padding:12px 22px;font-family:Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">Abrir el reporte</a></td></tr></table>
  </td></tr>
  <tr><td style="border-top:1px solid #DCDCD5;padding:14px 24px;font-size:11px;line-height:1.5;color:#86867F;">Recibes este correo porque figuras como destinatario del reporte semanal de esta obra en ObraPro. Para dejar de recibirlo, pide a quien administra la obra que te quite de la lista.</td></tr>
</table></td></tr></table></body></html>`;
}

export function construirTextoReporte(c: CorreoReporte): string {
  return [
    `${c.obraNombre} — ${c.semanaEtiqueta}`,
    c.organizacionNombre,
    "",
    c.texto,
    ...(c.puntosAtencion.length ? ["", "Puntos de atención:", ...c.puntosAtencion.map((p) => `- ${p}`)] : []),
    "",
    ...c.cifras.map((f) => `${f.etiqueta}: ${f.valor}`),
    "",
    ...(c.borradorSinRevisar ? [AVISO_BORRADOR] : []),
    ...(c.conIA ? [AVISO_IA_CORREO] : []),
    ...(c.resumenAutomaticoNoDisponible ? [AVISO_SIN_RESUMEN] : []),
    `Abrir el reporte: ${c.enlace}`,
  ].join("\n");
}

export const correoReporteSemanal: PuertoCorreo = {
  async enviar(c) {
    const from = remitente(process.env.RESEND_FROM_REPORTES, "ObraPro <no-reply@obrapro.cl>");
    // Sin proveedor (ni Resend ni SMTP) el transporte único responde ok:false
    // con el motivo y avisa; no se exige aquí RESEND_API_KEY porque con solo
    // SMTP configurado el correo sí sale.
    try {
      // Un correo por destinatario: nadie ve las direcciones de los demás.
      const html = construirHtmlReporte(c);
      const text = construirTextoReporte(c);
      let fallidos = 0;
      let sinProveedor = 0;
      for (const to of c.destinatarios) {
        const r = await enviarPorResend(
          { from, to, subject: c.asunto, html, text },
          { etiqueta: "email:reporte-semanal", evento: "reporte_semanal", destinatarioTipo: "usuario" },
        );
        if (!r.ok) {
          fallidos++;
          if (r.motivo === "sin_clave") sinProveedor++;
        }
      }
      if (fallidos > 0 && sinProveedor === fallidos) {
        // Ni Resend ni SMTP configurados: lo dice el transporte único.
        return { ok: false, error: "El envío de correos no está configurado en el servidor." };
      }
      if (fallidos > 0) {
        return { ok: false, error: `No se pudo enviar a ${fallidos} de ${c.destinatarios.length} destinatarios.` };
      }
      return { ok: true };
    } catch (err) {
      console.error("[email:reporte-semanal] Excepción al enviar:", err);
      return { ok: false, error: "No se pudo enviar el correo." };
    }
  },
};
