/**
 * OBRAPRO CHILE — Resumen diario de plazos legales por vencer o vencidos
 * (Ley Karin y derechos ARCOP).
 *
 * Privacidad: el correo NO lleva nombres, RUT ni descripción de los hechos.
 * Solo el código de seguimiento (o id de la solicitud), el tipo y los días que
 * restan. El detalle se ve en el panel, con sesión.
 */
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";

export interface ItemPlazoLegal {
  /** "karin" | "arcop" */
  origen: "karin" | "arcop";
  /** Código de seguimiento (Karin) o id de la solicitud (ARCOP). */
  codigo: string;
  /** Tipo ya traducido: "Acoso laboral", "Rectificación", … */
  tipo: string;
  severidad: "por_vencer" | "vencido";
  /** Texto legible del plazo: "Quedan 2 días hábiles", "Vencida hace 3 días". */
  plazoTexto: string;
}

export interface ResumenPlazosLegalesParams {
  destinatario: string;
  empresaNombre: string;
  items: ItemPlazoLegal[];
  appOrigin: string;
  organizationId: string;
}

export function htmlPlazosLegales(p: ResumenPlazosLegalesParams): string {
  const filas = p.items
    .map((i) => {
      const color = i.severidad === "vencido" ? "#B91C1C" : "#B45309";
      const estado = i.severidad === "vencido" ? "VENCIDO" : "POR VENCER";
      const fuente = i.origen === "karin" ? "Ley Karin" : "Derechos ARCOP";
      return `<tr style="border-bottom:1px solid #E5E7EB;">
      <td style="padding:10px 8px;font-size:12px;color:#374151;">${esc(fuente)}</td>
      <td style="padding:10px 8px;font-size:12px;color:#111827;">${esc(i.codigo)}</td>
      <td style="padding:10px 8px;font-size:12px;color:#374151;">${esc(i.tipo)}</td>
      <td style="padding:10px 8px;font-size:12px;font-weight:700;color:${color};">${estado}</td>
      <td style="padding:10px 8px;font-size:12px;color:#374151;">${esc(i.plazoTexto)}</td>
    </tr>`;
    })
    .join("");
  return `<!DOCTYPE html>
<html lang="es"><body style="margin:0;padding:24px;background:#F3F4F6;font-family:Arial,sans-serif;">
<div style="max-width:640px;margin:0 auto;background:#fff;padding:24px;">
  <h2 style="margin:0 0 8px;font-size:18px;color:#111827;">Plazos legales que requieren atención</h2>
  <p style="margin:0 0 16px;font-size:13px;color:#374151;">${esc(p.empresaNombre)}: hay ${p.items.length} caso(s) con plazo por vencer o vencido. Por privacidad este correo no incluye datos de las personas; revisa el detalle en el panel.</p>
  <table style="width:100%;border-collapse:collapse;">
    <thead><tr style="text-align:left;font-size:11px;color:#6B7280;">
      <th style="padding:6px 8px;">Materia</th><th style="padding:6px 8px;">Código</th><th style="padding:6px 8px;">Tipo</th><th style="padding:6px 8px;">Estado</th><th style="padding:6px 8px;">Plazo</th>
    </tr></thead>
    <tbody>${filas}</tbody>
  </table>
  <p style="margin:20px 0 0;font-size:13px;">
    <a href="${p.appOrigin}/dashboard/rrhh/ley-karin" style="color:#1D4ED8;">Abrir denuncias Ley Karin</a> ·
    <a href="${p.appOrigin}/dashboard/rrhh/derechos-arcop" style="color:#1D4ED8;">Abrir derechos ARCOP</a>
  </p>
  <p style="margin:16px 0 0;font-size:11px;color:#6B7280;">Ayuda de gestión: los plazos de Ley Karin se cuentan en días hábiles de lunes a viernes sin descontar feriados, así que pueden marcar vencido uno o dos días antes. No sustituye el cómputo legal formal.</p>
</div></body></html>`;
}

export async function notificarPlazosLegales(
  p: ResumenPlazosLegalesParams,
): Promise<ResultadoEmail> {
  const vencidos = p.items.filter((i) => i.severidad === "vencido").length;
  const asunto = `Plazos legales de RR.HH.: ${vencidos} vencido(s), ${p.items.length - vencidos} por vencer`;
  return enviarEmail(p.destinatario, asunto, htmlPlazosLegales(p), "plazos-legales", {
    evento: "plazos_legales",
    destinatarioTipo: "usuario",
    organizationId: p.organizationId,
  });
}
