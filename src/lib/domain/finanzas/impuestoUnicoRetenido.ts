import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

/**
 * Impuesto único de segunda categoría retenido a los trabajadores del período.
 * Los borradores no cuentan: todavía no son un sueldo pagado ni una retención.
 */
export function impuestoUnicoRetenido(
  liquidaciones: readonly Pick<LiquidacionSueldo, "estado" | "impuestoUnico">[],
): number {
  return liquidaciones
    .filter((l) => l.estado !== "borrador")
    .reduce((suma, l) => suma + (Number.isFinite(l.impuestoUnico) ? (l.impuestoUnico as number) : 0), 0);
}
