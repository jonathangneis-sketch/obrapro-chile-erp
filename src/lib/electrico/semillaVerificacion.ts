/**
 * Semilla de la verificación RIC a partir del proyecto real.
 *
 * La pestaña de verificación partía de un proyecto de referencia (80 m², 6 kW,
 * tres circuitos, tablero con todo declarado) que salía como «cumple» sin que
 * nadie hubiera declarado nada. En el flujo guiado se siembra con lo que el
 * proyecto realmente tiene (superficie, potencia y circuitos del cuadro de
 * cargas) y las declaraciones del tablero parten SIN declarar.
 */

import {
  esConjuntoHabitacional,
  tipoInstalacionDeTipo,
  tipoProyectoPorId,
} from "@/lib/electrico/tipoProyecto";
import type {
  CircuitoProyecto,
  ProyectoRIC,
  TipoCircuito,
  TipoInstalacion,
} from "@/lib/electrico/pliegos/verificador";

export interface CircuitoReal {
  id: string;
  tipo: TipoCircuito;
  inA: number;
  seccionMm2: number;
  diferencial30mA: boolean;
  /** Caída de tensión del circuito (%), redondeada a 2 decimales; ausente si no se calculó. */
  caidaTensionPct?: number;
}

export interface DatosRealesRIC {
  tipo: TipoInstalacion | null;
  /** Conjunto habitacional (RIC N°18 6.2.1.2); undefined = sin tipo elegido. */
  conjuntoHabitacional?: boolean;
  /** Empalme en media tensión declarado en «Datos»; undefined = sin declarar. */
  empalmeMT?: boolean;
  superficieM2: number | null;
  potenciaKw: number;
  circuitos: CircuitoReal[];
}

/** Declaraciones del tablero que el proyectista aún no ha confirmado. */
export const TABLERO_SIN_DECLARAR: ProyectoRIC["tablero"] = {
  omnipolarGeneral: false,
  lucesPilotoPorFase: false,
  instrumentosVyI: false,
  reservaPct: 0,
  gradoIP: 0,
  ubicacion: "INTERIOR",
};

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Actualiza solo lo que sale del cuadro de cargas; respeta las declaraciones del usuario. */
export function actualizarDesdeCuadroDeCargas(
  proyecto: ProyectoRIC,
  reales: DatosRealesRIC,
): ProyectoRIC {
  const circuitos: CircuitoProyecto[] = reales.circuitos.map((c) => ({ ...c }));
  return {
    ...proyecto,
    tipo: reales.tipo ?? proyecto.tipo,
    conjuntoHabitacional:
      reales.conjuntoHabitacional ?? proyecto.conjuntoHabitacional,
    empalmeMT: reales.empalmeMT ?? proyecto.empalmeMT,
    superficieM2: reales.superficieM2 ?? proyecto.superficieM2,
    potenciaInstaladaKw: redondear(reales.potenciaKw),
    circuitos,
  };
}

/**
 * Primera siembra: además de lo anterior, deja sin declarar lo que solo el
 * proyectista puede afirmar (tablero, empalme, alimentador, caídas, tierra).
 */
export function sembrarProyectoRIC(
  base: ProyectoRIC,
  reales: DatosRealesRIC,
): ProyectoRIC {
  return {
    ...actualizarDesdeCuadroDeCargas(base, reales),
    empalmeAmp: undefined,
    alimentadorSeccionMm2: undefined,
    caidaAlimentadorPct: undefined,
    caidaDerivacionPct: undefined,
    resistenciaTierraServicioOhm: undefined,
    tierraServicio: {},
    tablero: { ...TABLERO_SIN_DECLARAR },
    memoria: {},
  };
}

export function tipoInstalacionDePlantilla(
  plantillaId: string | null | undefined,
): TipoInstalacion | null {
  return tipoInstalacionDeTipo(plantillaId);
}

/** Un circuito del cuadro de cargas, en la forma mínima que necesita la semilla. */
export interface CircuitoCuadro {
  id: string;
  nombre: string;
  /** Valor del enum `CircuitType` del cuadro de cargas. */
  tipo: string;
  /** Con cantidad, potencia y largo declarados; un circuito incompleto no se siembra. */
  completo: boolean;
  breakerAmperes: number;
  sectionMm2: number;
  diferencialLabel?: string;
  /** Caída de tensión calculada por el motor (%); null si el circuito no se calculó. */
  caidaPct?: number | null;
}

const TIPO_CUADRO: Record<string, TipoCircuito> = {
  Iluminación: "ILUMINACION",
  "Enchufes Normales": "ENCHUFES",
  Climatización: "CLIMA",
  Fuerza: "FUERZA",
  "Circuito Especial": "OTRO",
};

export function construirDatosRealesRIC(entrada: {
  plantillaId: string | null;
  superficieM2: number | null;
  potenciaKw: number;
  circuitos: CircuitoCuadro[];
  /** Empalme en media tensión; null = sin declarar (no se siembra nada). */
  empalmeMT?: boolean | null;
}): DatosRealesRIC {
  const circuitos: CircuitoReal[] = entrada.circuitos
    .filter((c) => c.completo && TIPO_CUADRO[c.tipo] !== undefined)
    .map((c, i) => ({
      id: c.nombre.trim() || `C${i + 1}`,
      tipo: TIPO_CUADRO[c.tipo],
      inA: c.breakerAmperes,
      seccionMm2: c.sectionMm2,
      diferencial30mA: /\b30\s*mA\b/i.test(c.diferencialLabel ?? ""),
      ...(typeof c.caidaPct === "number" && Number.isFinite(c.caidaPct)
        ? { caidaTensionPct: redondear(c.caidaPct) }
        : {}),
    }));
  return {
    tipo: tipoInstalacionDePlantilla(entrada.plantillaId),
    ...(tipoProyectoPorId(entrada.plantillaId)
      ? { conjuntoHabitacional: esConjuntoHabitacional(entrada.plantillaId) }
      : {}),
    ...(typeof entrada.empalmeMT === "boolean"
      ? { empalmeMT: entrada.empalmeMT }
      : {}),
    superficieM2: entrada.superficieM2,
    potenciaKw: entrada.potenciaKw,
    circuitos,
  };
}
