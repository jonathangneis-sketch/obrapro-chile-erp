/**
 * ObraPro Chile — Correo de cobranza: facturas emitidas vencidas sin cobrar.
 *
 * Privacidad: el asunto y el cuerpo NO llevan nombre de la empresa, de los
 * clientes, RUT ni folios. Solo cantidad, monto total y días de atraso, con el
 * enlace a Cuentas por cobrar (se entra con sesión).
 */
import { escapeHtml as esc } from "@/lib/utils/escapeHtml";
import { formatCLP } from "@/lib/formato";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";
import type { ResumenCobranza } from "@/lib/domain/finanzas/cobranza";

export interface AvisoCobranzaParams {
  destinatario: string;
  organizationId: string;
  resumen: ResumenCobranza;
  /** URL absoluta de Cuentas por cobrar. */
  enlace: string;
}

export function asuntoAvisoCobranza(cantidad: number): string {
  return cantidad === 1
    ? "Tienes 1 factura vencida sin cobrar"
    : `Tienes ${cantidad} facturas vencidas sin cobrar`;
}

export function htmlAvisoCobranza(p: AvisoCobranzaParams): string {
  const { cantidad, monto, diasMayorAtraso } = p.resumen;
  return `<!DOCTYPE html>
<html lang="es"><body style="margin:0;padding:24px;background:#F3F4F6;font-family:Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;background:#fff;padding:24px;">
  <h2 style="margin:0 0 12px;font-size:18px;color:#111827;">${esc(asuntoAvisoCobranza(cantidad))}</h2>
  <p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.6;">Suman <strong>${esc(formatCLP(monto))}</strong> por cobrar (sin contar la retención de garantía). La más atrasada lleva <strong>${diasMayorAtraso} día${diasMayorAtraso === 1 ? "" : "s"}</strong> vencida. Por privacidad este correo no incluye nombres de clientes ni folios: revisa el detalle en Cuentas por cobrar.</p>
  <p style="margin:0 0 8px;"><a href="${esc(p.enlace)}" style="display:inline-block;padding:12px 24px;background:#050505;color:#fff;text-decoration:none;font-size:14px;font-weight:700;">Ir a Cuentas por cobrar</a></p>
  <p style="margin:16px 0 0;font-size:11px;color:#6B7280;">Recibes este correo por ser el contacto de administración de tu organización en ObraPro. Llega una vez por semana mientras haya facturas vencidas.</p>
</div></body></html>`;
}

export async function enviarAvisoCobranza(p: AvisoCobranzaParams): Promise<ResultadoEmail> {
  return enviarEmail(
    p.destinatario,
    asuntoAvisoCobranza(p.resumen.cantidad),
    htmlAvisoCobranza(p),
    "cobranza",
    { evento: "cobranza_facturas_vencidas", destinatarioTipo: "usuario", organizationId: p.organizationId },
  );
}
