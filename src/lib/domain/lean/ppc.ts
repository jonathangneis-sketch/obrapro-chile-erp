import type { EstadoTarjetaLean, TarjetaLean } from "@/types/leanTypes";

export interface ResumenPlanSemanal {
  total: number;
  terminadas: number;
  enCurso: number;
  bloqueadas: number;
  porHacer: number;
  /** Tarjetas terminadas sobre el total comprometido en la semana. */
  ppc: number;
}

/**
 * Resumen del tablero Lean. El PPC no se calcula en el componente para que la
 * regla (terminadas / comprometidas) sea la misma en pantalla, reportes y
 * pruebas. Un tablero vacío devuelve 0, no «Sin registro»: no hay compromisos
 * que medir.
 */
export function calcularResumenPlanSemanal(
  tarjetas: readonly Pick<TarjetaLean, "estado">[],
): ResumenPlanSemanal {
  let terminadas = 0;
  let enCurso = 0;
  let bloqueadas = 0;
  let porHacer = 0;

  for (const tarjeta of tarjetas) {
    switch (tarjeta.estado) {
      case "TERMINADA":
        terminadas += 1;
        break;
      case "EN_CURSO":
        enCurso += 1;
        break;
      case "BLOQUEADA":
        bloqueadas += 1;
        break;
      case "POR_HACER":
        porHacer += 1;
        break;
    }
  }

  const total = tarjetas.length;
  const ppc = total === 0 ? 0 : Math.round((terminadas / total) * 100);

  return { total, terminadas, enCurso, bloqueadas, porHacer, ppc };
}

/** Avance que corresponde a cada estado al mover una tarjeta. */
export function avanceParaEstado(estado: EstadoTarjetaLean): number {
  if (estado === "TERMINADA") return 100;
  if (estado === "EN_CURSO") return 50;
  return 0;
}

/**
 * Siguiente estado en la vista móvil. «BLOQUEADA» vuelve a «POR_HACER»: el
 * botón de terreno desbloquea, no cierra la tarea.
 */
export function siguienteEstadoMovil(
  estado: EstadoTarjetaLean,
): EstadoTarjetaLean {
  switch (estado) {
    case "POR_HACER":
      return "EN_CURSO";
    case "EN_CURSO":
      return "TERMINADA";
    case "BLOQUEADA":
      return "POR_HACER";
    case "TERMINADA":
      return "TERMINADA";
  }
}
