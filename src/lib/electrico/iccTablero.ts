/**
 * Corriente de cortocircuito estimada en el tablero y contraste con el poder
 * de corte (Icu) declarado de cada protección — RIC N°18 6.2.3.2.7.
 *
 * Módulo puro. NO inventa la Icc: el dato de partida es la que informa la
 * distribuidora en el empalme (`iccEmpalmeKA`, declarada por el proyectista).
 * Sin ella no hay estimación («por declarar»). Con ella se aplica el método
 * de impedancias de `pliegos/cortocircuito.ts` (IEC 60909 simplificado) sumando
 * el alimentador declarado (sección y largo). Es una ESTIMACIÓN de apoyo: la
 * Icc oficial para tramitar la entrega la informa la distribuidora, y la
 * coordinación fina (filiación, selectividad) queda `verificar`.
 *
 * Hipótesis que el resultado declara siempre: conductor de cobre, resistividad
 * a 20 °C (cota superior de Icc), X/R de la fuente = 3 (valor por defecto del
 * módulo de cortocircuito) y reactancia de cable típica de BT.
 */

import { calcularCascada } from "@/lib/electrico/pliegos/cortocircuito";
import {
  etiquetaIcu,
  icuNumerico,
  type ProteccionDeclarada,
} from "@/lib/electrico/protecciones";

export const FUENTE_ICC = "RIC N°18 6.2.3.2.7";

export type EstadoIcc =
  /** Se estimó la Icc en el tablero con los datos declarados. */
  | "estimada"
  /** Falta la Icc del empalme que informa la distribuidora. */
  | "sin_icc_empalme"
  /** Hay Icc de empalme pero falta la sección o el largo del alimentador. */
  | "sin_alimentador";

export interface EstimacionIcc {
  estado: EstadoIcc;
  /** Icc informada por la distribuidora en el empalme (kA), si se declaró. */
  iccEmpalmeKA: number | null;
  /** Icc máxima estimada en el tablero (kA), si se pudo estimar. */
  iccTableroKA: number | null;
  /** Texto corto para mostrar en pantalla y en la memoria. */
  descripcion: string;
  hipotesis: string[];
}

const HIPOTESIS: readonly string[] = [
  "Alimentador de cobre, resistividad a 20 °C (da una Icc igual o mayor a la real: cota conservadora).",
  "Relación X/R de la fuente = 3 y reactancia de cable típica de baja tensión.",
  "La Icc en el empalme la informa la distribuidora; este valor no la reemplaza.",
];

/** Lee un número en kA (> 0) desde texto con coma o punto; null si no es válido. */
export function iccDeclaradaKA(valor: string | number | undefined | null): number | null {
  if (valor === undefined || valor === null) return null;
  const n = parseFloat(String(valor).trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const fmt = (n: number) =>
  n.toLocaleString("es-CL", { maximumFractionDigits: 2 });

/**
 * Estima la Icc máxima en el tablero a partir de la Icc declarada del empalme y
 * del alimentador. Monofásico: se trata la Icc declarada como corriente de
 * falla fase-neutro del empalme (220 V) y el resultado es una cota superior
 * (el lazo real suma también la impedancia del neutro).
 */
export function estimarIccTablero(entrada: {
  iccEmpalmeKA: number | null;
  alimentadorSeccionMm2?: number | null;
  alimentadorLargoM?: number | null;
  fases: 1 | 3;
}): EstimacionIcc {
  const icc = entrada.iccEmpalmeKA;
  if (icc === null || !(icc > 0)) {
    return {
      estado: "sin_icc_empalme",
      iccEmpalmeKA: null,
      iccTableroKA: null,
      descripcion:
        "Icc del empalme por declarar: la informa la distribuidora; sin ella no se estima la Icc en el tablero.",
      hipotesis: [...HIPOTESIS],
    };
  }
  const sec = entrada.alimentadorSeccionMm2;
  const largo = entrada.alimentadorLargoM;
  if (!(typeof sec === "number" && sec > 0) || !(typeof largo === "number" && largo > 0)) {
    return {
      estado: "sin_alimentador",
      iccEmpalmeKA: icc,
      iccTableroKA: null,
      descripcion: `Icc del empalme ${fmt(icc)} kA declarada; falta la sección o el largo del alimentador para estimar la Icc en el tablero.`,
      hipotesis: [...HIPOTESIS],
    };
  }
  // El módulo de cortocircuito trabaja con tensión de línea; en monofásico se
  // entrega 220·√3 para que U0 = 220 V.
  const tensionV = entrada.fases === 3 ? 400 : 220 * Math.sqrt(3);
  const nodos = calcularCascada({ tipo: "RED_BT", icc3Ka: icc, tensionV }, [
    { nombre: "Tablero", seccionMm2: sec, largoM: largo },
  ]);
  const enTablero = nodos[nodos.length - 1];
  // La Icc en el tablero no puede superar la del empalme.
  const iccTablero = Math.min(enTablero.icc3MaxKa, icc);
  return {
    estado: "estimada",
    iccEmpalmeKA: icc,
    iccTableroKA: iccTablero,
    descripcion: `Icc estimada en el tablero ${fmt(iccTablero)} kA (empalme ${fmt(icc)} kA, alimentador ${fmt(sec)} mm² × ${fmt(largo)} m).`,
    hipotesis: [...HIPOTESIS],
  };
}

export type EstadoIcu = "suficiente_estimado" | "insuficiente" | "icu_por_declarar" | "sin_estimacion";

export interface ContrasteIcu {
  nombre: string;
  icuKA: number | null;
  estado: EstadoIcu;
  mensaje: string;
}

/**
 * Contrasta el Icu declarado de cada protección con la Icc estimada. Nunca da
 * «cumple» a secas: con la estimación suficiente dice «suficiente (estimado)».
 * Un Icu menor que la Icc exige reespecificar o coordinar (filiación).
 */
export function contrastarIcu(
  estimacion: EstimacionIcc,
  protecciones: readonly { nombre: string; proteccion: ProteccionDeclarada }[],
): ContrasteIcu[] {
  return protecciones.map(({ nombre, proteccion }) => {
    const icu = icuNumerico(proteccion.icuKA);
    if (icu === null) {
      return {
        nombre,
        icuKA: null,
        estado: "icu_por_declarar" as const,
        mensaje: `${nombre}: ${etiquetaIcu(proteccion)}.`,
      };
    }
    if (estimacion.iccTableroKA === null) {
      return {
        nombre,
        icuKA: icu,
        estado: "sin_estimacion" as const,
        mensaje: `${nombre}: ${etiquetaIcu(proteccion)}; sin Icc estimada no se contrasta.`,
      };
    }
    const icc = estimacion.iccTableroKA;
    return icu >= icc
      ? {
          nombre,
          icuKA: icu,
          estado: "suficiente_estimado" as const,
          mensaje: `${nombre}: ${etiquetaIcu(proteccion)} ≥ Icc estimada ${fmt(icc)} kA (suficiente según la estimación; verificar con la Icc de la distribuidora).`,
        }
      : {
          nombre,
          icuKA: icu,
          estado: "insuficiente" as const,
          mensaje: `${nombre}: ${etiquetaIcu(proteccion)} < Icc estimada ${fmt(icc)} kA. Reespecificar el equipo o coordinar con la protección aguas arriba (filiación).`,
        };
  });
}

/** Cuántas protecciones quedan con Icu insuficiente según la estimación. */
export const hayIcuInsuficiente = (c: readonly ContrasteIcu[]): boolean =>
  c.some((x) => x.estado === "insuficiente");
