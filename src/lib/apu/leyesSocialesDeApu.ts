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

/**
 * Hasta dic-2026 el asistente de APU guardaba las leyes sociales también como
 * `factorAjuste` de la mano de obra (1,65 con 65 %). Al recalcular se cobraban
 * dos veces: $272.250 en vez de $165.000 para 2 jornadas de $50.000. Una línea
 * con ese factor exacto es de esa época: se devuelve a 1.
 */
export function sinLeyesDuplicadas<T extends Pick<APU, "leyesSocialesPct" | "detalles">>(apu: T): T {
  const factorViejo = 1 + apu.leyesSocialesPct;
  const duplicada = (d: APU["detalles"][number]) =>
    apu.leyesSocialesPct > 0 &&
    d.recurso?.categoria === "MANO_OBRA" &&
    Math.abs(d.factorAjuste - factorViejo) < 0.0005;
  if (!apu.detalles?.some(duplicada)) return apu;
  return {
    ...apu,
    detalles: apu.detalles.map((d) => (duplicada(d) ? { ...d, factorAjuste: 1 } : d)),
  };
}

/** Un ajuste así de alto en mano de obra suele ser leyes sociales duplicadas con otro porcentaje. */
export function ajusteManoObraSospechoso(apu: APU): boolean {
  return apu.detalles.some((d) => d.recurso.categoria === "MANO_OBRA" && d.factorAjuste >= 1.4);
}
