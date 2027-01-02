import { esFechaVencida } from "@/lib/utils/fechaChile";

/**
 * Un subcontrato tiene el F30 al día si tiene F30 y F30-1 Y el F30 no está
 * vencido por fecha. Regla única para Subcontratos y Reportes: antes la
 * pantalla de Subcontratos miraba solo los booleanos y mostraba «Vigente» un
 * F30 que vencía el mes pasado.
 */
export function f30SubcontratoAlDia(
  s: { tieneF30AlDia?: boolean; tieneF30_1AlDia?: boolean; vencimientoF30?: string | null },
  hoy: Date = new Date(),
): boolean {
  return !!s.tieneF30AlDia && !!s.tieneF30_1AlDia && !esFechaVencida(s.vencimientoF30 ?? null, hoy);
}
