/**
 * Alerta de desviación de costo y plazo de una obra (valor ganado, EVM).
 *
 * CPI = valor ganado ÷ costo real   (< 1: cada peso gastado produjo menos obra)
 * SPI = avance real ÷ avance planificado (< 1: la obra va atrasada)
 *
 * Los índices los calcula `evmService` con los datos reales del presupuesto,
 * el parte diario y la Carta Gantt; esta función PURA solo decide cómo
 * mostrarlos: en rango, alerta o sin dato. El umbral es una decisión de
 * gestión (no una norma): por defecto 5 %, y se puede pasar otro.
 */

import { formatCLP } from "@/lib/formato";

export const UMBRAL_DESVIACION_POR_DEFECTO = 0.05;

/** "parcial": el índice es favorable, pero deja fuera parte del presupuesto; no se afirma «al día». */
export type EstadoIndice = "en_rango" | "parcial" | "alerta" | "sin_dato";

export interface LecturaIndice {
  valor: number | null;
  estado: EstadoIndice;
  /** Desviación respecto de 1, en porcentaje con signo (−8 = 8 % peor de lo esperado). */
  desviacionPct: number | null;
  texto: string;
}

export interface LecturaEVM {
  cpi: LecturaIndice;
  spi: LecturaIndice;
  /** true si alguno de los dos está en alerta. */
  hayAlerta: boolean;
}

function leer(
  valor: number | null | undefined,
  umbral: number,
  nombre: "costo" | "plazo",
  faltante: string,
): LecturaIndice {
  // Un SPI de 0 es dato: había obra programada y no se ha hecho nada.
  const minimoValido = (n: number) => (nombre === "plazo" ? n >= 0 : n > 0);
  if (valor === null || valor === undefined || !Number.isFinite(valor) || !minimoValido(valor)) {
    return { valor: null, estado: "sin_dato", desviacionPct: null, texto: faltante };
  }
  const desviacionPct = Math.round((valor - 1) * 1000) / 10;
  const alerta = valor < 1 - umbral;
  const texto = alerta
    ? nombre === "costo"
      ? `Sobre costo: ${Math.abs(desviacionPct)} % menos obra por peso gastado`
      : `Atraso: ${Math.abs(desviacionPct)} % bajo lo programado`
    : desviacionPct >= 0
      ? nombre === "costo"
        ? "Dentro de costo"
        : "Al día o adelantada"
      : `Desvío leve (${desviacionPct} %)`;
  return { valor, estado: alerta ? "alerta" : "en_rango", desviacionPct, texto };
}

export function leerDesviacionEVM(
  indices: {
    cpi: number | null;
    spi: number | null;
    sinPresupuesto?: boolean;
    sinProgramacion?: boolean;
    programaSinEnlazar?: boolean;
    /** Monto de las partidas que no están en el Gantt. */
    montoSinProgramar?: number;
    /** null = no se pudo leer el libro de costos (el costo real está incompleto). */
    costoSinPartida?: number | null;
  },
  umbral: number = UMBRAL_DESVIACION_POR_DEFECTO,
): LecturaEVM {
  const u = Number.isFinite(umbral) && umbral > 0 && umbral < 1 ? umbral : UMBRAL_DESVIACION_POR_DEFECTO;
  const cpi = leer(
    indices.sinPresupuesto ? null : indices.cpi,
    u,
    "costo",
    indices.sinPresupuesto
      ? "Sin presupuesto cargado"
      : indices.costoSinPartida === null
        ? "Sin acceso al costo completo de la obra"
        : "Sin costo real registrado",
  );
  const spi = leer(
    indices.sinProgramacion ? null : indices.spi,
    u,
    "plazo",
    indices.sinProgramacion
      ? "Sin Carta Gantt"
      : indices.programaSinEnlazar
        ? "Las tareas del Gantt no están enlazadas a partidas"
        : "Sin avance programado a la fecha",
  );
  const fuera = indices.montoSinProgramar ?? 0;
  if (fuera >= 1 && spi.valor !== null) {
    const nota = `${formatCLP(fuera)} del presupuesto sin programar`;
    if (spi.estado === "en_rango") {
      spi.estado = "parcial";
      spi.texto = `Parcial: ${nota}`;
    } else {
      spi.texto = `${spi.texto} · ${nota}`;
    }
  }
  return { cpi, spi, hayAlerta: cpi.estado === "alerta" || spi.estado === "alerta" };
}
