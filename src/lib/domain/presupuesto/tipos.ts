/**
 * Inteligencia de presupuesto — tipos de entrada.
 *
 * Estructuralmente compatible con `Partida` de presupuestoMaestroService, pero
 * sin importar Firebase: estos módulos son dominio puro y se prueban sin red.
 */
export interface PartidaPresupuesto {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  /** Monto presupuestado de la partida (CLP). */
  subtotal: number;
  /** Avance físico 0–100. */
  avancePct?: number;
  /** Metrado físico ejecutado acumulado, en la unidad de la partida. */
  cantidadEjecutada?: number;
  /** Costo real incurrido (consumido en obra). */
  costoIncurridoTotal?: number;
  /** Costo comprometido: OC aprobadas aún no recibidas ni consumidas. */
  costoComprometido?: number;
  especialidad?: string;
  /** Clave de cubicación que respalda la partida (ver presupuestoMaestroService). */
  claveCubicacion?: string;
}

/** Monto presupuestado de una partida; cae a cantidad × precio si falta el subtotal. */
export function montoPartida(p: PartidaPresupuesto): number {
  return Number.isFinite(p.subtotal) ? p.subtotal : p.cantidad * p.precioUnitario;
}

export const ESPECIALIDAD_POR_DEFECTO = "General";
