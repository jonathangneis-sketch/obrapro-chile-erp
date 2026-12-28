import type { APU } from "@/types/apu";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia/defaults";

/**
 * Leyes sociales de un APU abierto en el constructor.
 *
 * Un APU antiguo puede no traer el dato. Usar 0 dejaría la mano de obra más
 * barata de lo real sin que nadie lo note, así que se usa el mismo valor por
 * defecto que el motor (`apuEngine`) y se marca para avisar en pantalla.
 * Un 0 escrito a propósito se respeta.
 */
export function leyesSocialesDeApu(valor: unknown): { pct: number; supuesto: boolean } {
  if (typeof valor === "number" && Number.isFinite(valor) && valor >= 0) {
    return { pct: valor, supuesto: false };
  }
  return { pct: CONFIGURACION_ECONOMICA_DEFAULT.leyesSocialesPct, supuesto: true };
}

/**
 * Cambia el porcentaje y recalcula las filas de mano de obra y el total. Sin
 * esto la pantalla mostraba el porcentaje nuevo con los costos del anterior.
 */
export function aplicarLeyesSociales(apu: APU, pct: number): APU {
  const detalles = apu.detalles.map((d) => {
    if (d.recurso.categoria !== "MANO_OBRA") return d;
    const subtotal = d.rendimiento * d.factorAjuste * d.recurso.precioSnapshot * (1 + pct);
    return Number.isFinite(subtotal) ? { ...d, subtotal: Number(subtotal.toFixed(2)) } : d;
  });
  const total = detalles.reduce((suma, d) => suma + (d.subtotal || 0), 0);
  return { ...apu, leyesSocialesPct: pct, detalles, costoDirecto: Number(total.toFixed(2)) };
}

/** Mano de obra sin leyes sociales: casi siempre es un olvido y abarata la oferta. */
export function manoDeObraSinLeyes(apu: APU): boolean {
  return apu.leyesSocialesPct === 0 && apu.detalles.some((d) => d.recurso.categoria === "MANO_OBRA");
}
