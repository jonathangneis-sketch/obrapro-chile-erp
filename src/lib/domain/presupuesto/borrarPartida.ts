/**
 * Resguardo para borrar una partida del presupuesto maestro (función pura).
 *
 * Borrar una partida con avance, costo o cobros deja huérfanos el costo
 * incurrido (bodega, mano de obra), el compromiso de OC y lo ya cobrado en
 * estados de pago: el EVM, la ficha y el EDP pierden la base sin aviso. Solo se
 * puede borrar una partida "limpia". La misma regla la aplica la pantalla y el
 * servicio (que relee el documento antes de borrar).
 */

export interface PartidaBorrable {
  avancePct?: number;
  cantidadEjecutada?: number;
  costoIncurridoTotal?: number;
  costoComprometido?: number;
  cantidadFacturada?: number;
}

const positivo = (n: unknown): boolean => typeof n === "number" && Number.isFinite(n) && n > 0;

/**
 * Motivo por el que la partida NO se puede eliminar, o null si se puede.
 */
export function motivoNoBorrarPartida(p: PartidaBorrable): string | null {
  const razones: string[] = [];
  if (positivo(p.avancePct) || positivo(p.cantidadEjecutada)) razones.push("avance registrado");
  if (positivo(p.costoIncurridoTotal)) razones.push("costo incurrido");
  if (positivo(p.costoComprometido)) razones.push("órdenes de compra comprometidas");
  if (positivo(p.cantidadFacturada)) razones.push("cantidades cobradas en estados de pago");
  if (razones.length === 0) return null;
  return `Esta partida tiene ${razones.join(", ")}: no se puede eliminar.`;
}

/** Error que lanza el servicio cuando la partida no se puede eliminar. */
export class PartidaNoBorrableError extends Error {
  /** Texto para la persona (ya redactado para pantalla, no es un error técnico). */
  readonly motivo: string;
  constructor(motivo: string) {
    super(motivo);
    this.name = "PartidaNoBorrableError";
    this.motivo = motivo;
  }
}
