/**
 * ObraPro Chile — Correo de cobranza: facturas emitidas vencidas sin cobrar.
 *
 * Privacidad: el asunto y el cuerpo NO llevan nombre de la empresa, de los
 * clientes, RUT ni folios. Solo cantidad, monto total y días de atraso, con el
 * enlace a Cuentas por cobrar (se entra con sesión).
 */
import { renderCorreo } from "./plantillaCorreo";
import { formatCLP } from "@/lib/formato";
import { enviarEmail, type ResultadoEmail } from "./enviarEmail";
import { claveDelDia } from "./transporteResend";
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
  return renderCorreo({
    categoria: "Cobranza",
    etiquetaEncabezado: "Recordatorio",
    tono: "aviso",
    titulo: asuntoAvisoCobranza(cantidad),
    parrafos: [
      `Suman **${formatCLP(monto)}** por cobrar (sin contar la retención de garantía). La más atrasada lleva **${diasMayorAtraso} día${diasMayorAtraso === 1 ? "" : "s"}** vencida.`,
      "Por privacidad este correo no incluye nombres de clientes ni folios: revisa el detalle en Cuentas por cobrar.",
    ],
    boton: { texto: "Ir a Cuentas por cobrar", url: p.enlace },
    nota: "Recibes este correo por ser el contacto de administración de tu organización en ObraPro. Llega una vez por semana mientras haya facturas vencidas.",
    preheader: `${cantidad} ${cantidad === 1 ? "factura vencida" : "facturas vencidas"} por ${formatCLP(monto)}`,
  }).html;
}

export async function enviarAvisoCobranza(p: AvisoCobranzaParams): Promise<ResultadoEmail> {
  return enviarEmail(
    p.destinatario,
    asuntoAvisoCobranza(p.resumen.cantidad),
    htmlAvisoCobranza(p),
    "cobranza",
    {
      evento: "cobranza_facturas_vencidas",
      destinatarioTipo: "usuario",
      organizationId: p.organizationId,
      claveIdempotencia: claveDelDia("cobranza", p.organizationId, p.destinatario),
    },
  );
}
