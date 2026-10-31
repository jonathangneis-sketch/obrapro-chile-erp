/**
 * Límites de potencia por clase de licencia de instalador SEC.
 *
 * SOLO para Gas y Sanitario. La ingeniería eléctrica usa
 * `lib/electrico/licenciaInstalador.ts` (DS 92 arts. 6° y 7°), porque el
 * decreto no define la licencia por un tope único en kW sino por tipo de
 * instalación (alumbrado / fuerza, con o sin alimentadores, riesgo, tensión).
 *
 * Una sola fuente para la ingeniería no eléctrica (antes estaba duplicada en
 * `MemoriaElectrica` y `MemoriaAlimentador`, sin referencia).
 *
 * Los valores son los que el producto traía y NO se han cotejado con el texto
 * oficial del reglamento de instaladores de la SEC. Mientras `verificado` sea
 * `false`, la interfaz dice «verificar con la SEC» y nunca bloquea en silencio:
 * el aviso informa, la decisión es del profesional.
 */

export type ClaseLicencia = "A" | "B" | "C" | "D";

export interface LimiteLicencia {
  clase: ClaseLicencia;
  /** Potencia máxima en kW; `null` = sin límite declarado. */
  kwMax: number | null;
  /** `false` hasta cotejar con el texto oficial vigente. */
  verificado: boolean;
}

export const CLASES_LICENCIA: readonly ClaseLicencia[] = ["D", "C", "B", "A"];

export const LIMITES_LICENCIA: Record<ClaseLicencia, LimiteLicencia> = {
  D: { clase: "D", kwMax: 10, verificado: false },
  C: { clase: "C", kwMax: 100, verificado: false },
  B: { clase: "B", kwMax: 500, verificado: false },
  A: { clase: "A", kwMax: null, verificado: false },
};

export type EstadoLicencia = "dentro" | "excede" | "sin-limite";

export interface EvaluacionLicencia {
  estado: EstadoLicencia;
  limiteKw: number | null;
  verificado: boolean;
  /** Texto corto para mostrar junto al resultado; vacío si no hay nada que avisar. */
  mensaje: string;
}

export function etiquetaLicencia(clase: ClaseLicencia): string {
  const limite = LIMITES_LICENCIA[clase].kwMax;
  return limite === null
    ? `Clase ${clase} (sin límite declarado)`
    : `Clase ${clase} (hasta ${limite} kW)`;
}

/** Compara la potencia instalada con el límite de la clase. No bloquea: informa. */
export function evaluarLicencia(
  clase: ClaseLicencia,
  potenciaKw: number,
): EvaluacionLicencia {
  const { kwMax, verificado } = LIMITES_LICENCIA[clase];
  const sufijo = verificado
    ? ""
    : " Límite por licencia: verificar con la SEC.";
  if (kwMax === null) {
    return { estado: "sin-limite", limiteKw: null, verificado, mensaje: "" };
  }
  if (!Number.isFinite(potenciaKw) || potenciaKw <= kwMax) {
    return { estado: "dentro", limiteKw: kwMax, verificado, mensaje: "" };
  }
  return {
    estado: "excede",
    limiteKw: kwMax,
    verificado,
    mensaje: `La potencia instalada (${potenciaKw.toFixed(1)} kW) supera el límite de la clase ${clase} (${kwMax} kW).${sufijo}`,
  };
}

/** Lee una clase guardada; cualquier otro valor cae en la más restrictiva. */
export function normalizarClaseLicencia(valor: unknown): ClaseLicencia {
  return valor === "A" || valor === "B" || valor === "C" || valor === "D"
    ? valor
    : "D";
}
