/**
 * Ajuste de saldo por Notas de Crédito / Débito (DTE 61 / 56).
 *
 * Una NC reduce lo que queda por cobrar/pagar de la factura que referencia y
 * una ND lo aumenta. Las notas anuladas no cuentan. Es la misma fórmula que
 * `FinanzasApplicationService.calcularMontoVigenteFactura`, expuesta como
 * función pura sobre la lista completa de notas para que CxC / CxP la apliquen
 * a todas sus filas con UNA sola lectura (en vez de una consulta por factura).
 *
 * Sin esto, CxC y CxP mostraban el monto ORIGINAL de la factura mientras
 * Notas y los Libros ya reflejaban la corrección: la misma factura con dos
 * saldos distintos según la pantalla.
 */
import type { NotaDTE } from "@/types/finanzas";

/** `facturaId → ajuste` (negativo si predominan notas de crédito). */
export function ajustesPorFactura(
  notas: Pick<NotaDTE, "facturaReferenciaId" | "tipo" | "estado" | "montoTotal">[],
): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const n of notas) {
    if (n.estado === "anulada") continue;
    const signo = n.tipo === "nota_credito" ? -1 : 1;
    mapa.set(n.facturaReferenciaId, (mapa.get(n.facturaReferenciaId) ?? 0) + signo * n.montoTotal);
  }
  return mapa;
}

/** Monto vigente de una factura: original + ajuste de notas, nunca negativo. */
export function montoVigente(montoOriginal: number, ajuste: number | undefined): number {
  return Math.max(0, montoOriginal + (ajuste ?? 0));
}
