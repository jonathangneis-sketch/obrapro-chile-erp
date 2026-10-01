/**
 * OBRAPRO CHILE — ¿Se puede marcar esta liquidación como pagada?
 *
 * Estado de la liquidación: borrador -> emitida -> pagada. El paso final
 * ("pagada") antes solo se alcanzaba eligiéndolo a mano en el formulario de
 * una liquidación nueva, lo que dejaba documentos "pagados" que jamás se
 * emitieron (sin PDF ni hash) y bloqueados para siempre por
 * `motivoLiquidacionCerrada`. Ahora solo se llega a "pagada" desde "emitida".
 *
 * Función pura: la misma pregunta la hacen la UI (habilitar el botón) y el
 * servidor (rechazar la petición).
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";

export type LiquidacionPagablePick = Pick<LiquidacionSueldo, "estado" | "emitidaEn" | "pdfStoragePath">;

/** Motivo por el que NO se puede marcar como pagada, o `null` si se puede. */
export function motivoNoPagable(
  liq: Partial<LiquidacionPagablePick> | null | undefined,
): string | null {
  if (!liq) return "la liquidación no existe";
  if (liq.estado === "pagada") return "ya está marcada como pagada";
  if (liq.estado !== "emitida" || !(liq.emitidaEn || liq.pdfStoragePath)) {
    return "primero debe emitirse el documento oficial";
  }
  return null;
}
