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
import { renderCorreo } from "./plantillaCorreo";
import { enviarPorResend, remitente } from "./transporteResend";

const AVISO_IA_CORREO = "Resumen redactado con ayuda de IA sobre cifras calculadas por el sistema; revísalo antes de tomar decisiones.";
const AVISO_SIN_RESUMEN = "Resumen automático no disponible esta semana: el texto se armó solo con las cifras calculadas por el sistema, sin redacción del asistente.";
const AVISO_BORRADOR = "Borrador generado automáticamente: aún no fue revisado por una persona.";

export function construirHtmlReporte(c: CorreoReporte): string {
  const avisos = [
    c.borradorSinRevisar ? AVISO_BORRADOR : null,
    c.conIA ? AVISO_IA_CORREO : null,
    c.resumenAutomaticoNoDisponible ? AVISO_SIN_RESUMEN : null,
  ].filter((x): x is string => x !== null);
  const pie =
    "Recibes este correo porque figuras como destinatario del reporte semanal de esta obra en ObraPro. Para dejar de recibirlo, pide a quien administra la obra que te quite de la lista.";
  return renderCorreo({
    categoria: `${c.organizacionNombre} · ${c.semanaEtiqueta}`,
    etiquetaEncabezado: "Reporte semanal",
    tono: avisos.length > 0 ? "aviso" : "info",
    titulo: c.obraNombre,
    parrafos: [
      c.texto,
      ...avisos.map((a) => `**Importante:** ${a}`),
      ...(c.puntosAtencion.length ? ["**Puntos de atención**"] : []),
    ],
    puntos: c.puntosAtencion.length ? c.puntosAtencion : undefined,
    filas: c.cifras.map((f) => ({ etiqueta: f.etiqueta, valor: f.valor })),
    boton: { texto: "Abrir el reporte", url: c.enlace },
    nota: pie,
    preheader: `${c.obraNombre} · ${c.semanaEtiqueta}`,
  }).html;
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
