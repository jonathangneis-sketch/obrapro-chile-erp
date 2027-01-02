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
import { IVA_TASA } from "@/lib/kernel/constants/tributario";

/** `facturaId → ajuste` (negativo si predominan notas de crédito). */
export function ajustesPorFactura(
  notas: Pick<NotaDTE, "facturaReferenciaId" | "tipo" | "estado" | "montoTotal" | "estadoDTE">[],
): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const n of notas) {
    if (n.estado === "anulada") continue;
    // Una nota electrónica que no llegó a emitirse (emitiendo/error) o que el
    // SII rechazó no corrige el saldo de la factura.
    if (n.estadoDTE === "emitiendo" || n.estadoDTE === "error" || n.estadoDTE === "rechazado") continue;
    const signo = n.tipo === "nota_credito" ? -1 : 1;
    mapa.set(n.facturaReferenciaId, (mapa.get(n.facturaReferenciaId) ?? 0) + signo * n.montoTotal);
  }
  return mapa;
}

/** Monto vigente de una factura: original + ajuste de notas, nunca negativo. */
export function montoVigente(montoOriginal: number, ajuste: number | undefined): number {
  return Math.max(0, montoOriginal + (ajuste ?? 0));
}

/**
 * Montos de una nota a partir del neto. Una nota sobre una factura exenta
 * (DTE 34) no lleva IVA: corrige un monto exento, así que el IVA es 0 y el
 * total es el neto. Antes se le sumaba 19% y la nota rebajaba un IVA débito
 * que la factura nunca tuvo.
 */
export function montosNota(neto: number, exenta: boolean): { iva: number; total: number } {
  const iva = exenta ? 0 : Math.round(neto * IVA_TASA);
  return { iva, total: neto + iva };
}

/** Neto que se precarga en una anulación total: el vigente completo si es exenta, sin IVA si es afecta. */
export function netoAnulacionTotal(vigente: number, exenta: boolean): number {
  return exenta ? vigente : Math.round(vigente / (1 + IVA_TASA));
}
