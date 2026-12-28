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
