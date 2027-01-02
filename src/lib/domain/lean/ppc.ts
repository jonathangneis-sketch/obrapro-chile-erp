import type { EstadoTarjetaLean, TarjetaLean } from "@/types/leanTypes";
import { semanaLean } from "@/lib/domain/asistentes/reuniones/ppc";
import { soloFecha } from "@/lib/domain/asistentes/reuniones/fechas";

export interface ResumenPlanSemanal {
  total: number;
  terminadas: number;
  enCurso: number;
  bloqueadas: number;
  porHacer: number;
  /** Tarjetas con término propuesto en la semana en curso (lunes–domingo). */
  comprometidasSemana: number;
  /** De las comprometidas en la semana, las TERMINADAS. */
  cumplidasSemana: number;
  /**
   * PPC de la semana en curso: cumplidas ÷ comprometidas, entero 0–100.
   * `null` si no hay tarjetas comprometidas esa semana (la pantalla muestra «—»).
   */
  ppc: number | null;
}

/**
 * Resumen del tablero Lean. El PPC no se calcula en el componente para que la
 * regla sea la misma en pantalla, reportes y pruebas.
 *
 * PPC = misma regla del reporte semanal (`calcularPpcSemana`) y de la reunión
 * (`calcularPpc`): tarjetas TERMINADAS ÷ tarjetas cuyo término propuesto cae en
 * la semana en curso. Antes se dividía por TODO el tablero, mezclando semanas, y
 * un tablero vacío mostraba 0 % (parecía incumplimiento). Los contadores de
 * columnas (en curso, bloqueadas…) siguen siendo del tablero completo.
 */
export function calcularResumenPlanSemanal(
  tarjetas: readonly Pick<TarjetaLean, "estado" | "fechaFinPropuesta">[],
  hoyISO: string,
): ResumenPlanSemanal {
  let terminadas = 0;
  let enCurso = 0;
  let bloqueadas = 0;
  let porHacer = 0;
  let comprometidasSemana = 0;
  let cumplidasSemana = 0;
  const semana = semanaLean(hoyISO);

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
    const fin = soloFecha(tarjeta.fechaFinPropuesta);
    if (fin && fin >= semana.inicio && fin <= semana.fin) {
      comprometidasSemana += 1;
      if (tarjeta.estado === "TERMINADA") cumplidasSemana += 1;
    }
  }

  const total = tarjetas.length;
  const ppc =
    comprometidasSemana === 0 ? null : Math.round((cumplidasSemana / comprometidasSemana) * 100);

  return { total, terminadas, enCurso, bloqueadas, porHacer, comprometidasSemana, cumplidasSemana, ppc };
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
