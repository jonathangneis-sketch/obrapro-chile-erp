/**
 * PROFESSIONAL THERMAL ENGINEERING ENGINE: ObraPro Chile
 * Standard: OGUC Art. 4.1.10 (DS N°15 MINVU, D.O. 27-may-2024, vigente desde 28-nov-2025)
 * Compliance: PROTOCOL V3 - Zonificación Climática e Infiltraciones (CEV)
 *
 * ALCANCE: los límites de ZONAS_CLIMATICAS_OGUC son la fuente ÚNICA de U
 * máximo opaco del ERP (validators.ts los importa). Las 9 zonas (A–I) quedaron
 * cotejadas valor por valor el 6-nov-2026 contra la Tabla 1 del Art. 4.1.10
 * OGUC, uso residencial, en el texto oficial de la BCN (DS N°15 V. y U.,
 * D.O. 27-05-2024, versión vigente desde 28-11-2025, idNorma 1203817). Los Rt
 * mínimos de esa tabla son el inverso de estos U y calzan en todas las zonas.
 * Zonas según NCh1079:2019; método de cálculo NCh853:2021 (D.Ex. N°40
 * V. y U. 2025, rige desde 27-nov-2025).
 * Los resultados de auditProject quedan siempre en estado "verificar"; no
 * emiten cumplimiento.
 *
 * Puertas y ventanas: el estándar vigente NO usa un U máximo único por zona.
 * - Puertas opacas (uso RESIDENCIAL, Tabla 1): 1,70 W/m²K en zonas B a I; la
 *   Zona A no tiene exigencia ("---" en la tabla oficial), por eso es null.
 *   Educación y salud tienen su propia tabla (Tabla 10), no modelada aquí.
 * - Ventanas (uso RESIDENCIAL): el estándar vigente NO es un U máximo por
 *   zona, sino una matriz de % máximo de superficie vidriada por orientación
 *   (Norte/Oriente-Poniente/Sur/Ohomogéneo) vs. U de la ventana — 12 columnas
 *   de U por 4 orientaciones por cada una de las 9 zonas. El campo `ventanas`
 *   de esta tabla es una simplificación (U máximo único) que NO refleja el
 *   mecanismo real de cumplimiento para uso residencial y debe tratarse como
 *   una referencia aproximada, no como el criterio normativo aplicable.
 */

import { resistenciasSuperficiales } from "@/lib/data/thermalData";

export type ZonaClimatica = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

// Parámetros Base de Cálculo (NCh 853 / Res Exenta N°1802)
export const CONDICIONES_INTERIORES = {
  tempIntC: 19.0,
  humedadRelativaIntPct: 75,
};

function resistenciaSuperficial(
  flujo: "horizontal" | "ascendente" | "descendente",
) {
  const resistencia = resistenciasSuperficiales.find(
    (item) => item.flujo === flujo,
  );
  if (!resistencia)
    throw new Error(`Falta resistencia superficial para flujo ${flujo}.`);
  return resistencia;
}

export const RESISTENCIAS_SUPERFICIALES = {
  rsi_techo: resistenciaSuperficial("ascendente").Rsi,
  rsi_muro: resistenciaSuperficial("horizontal").Rsi,
  rsi_piso_ventilado: resistenciaSuperficial("descendente").Rsi,
  rse: resistenciaSuperficial("horizontal").Rse,
};

export const CONDUCTIVIDAD_TERRENO = {
  lambda_g: 2.0, // W/mK
};

// Límites de Transmitancia Térmica U máximos (Referencia OGUC)
export const ZONAS_CLIMATICAS_OGUC: Record<
  ZonaClimatica,
  {
    techo: number;
    muro: number;
    pisoVentilado: number;
    /** null = la tabla oficial no fija exigencia para esa zona. */
    puertasOpacas: number | null;
    ventanas: number;
  }
> = {
  A: {
    techo: 0.84,
    muro: 2.1,
    pisoVentilado: 3.6,
    // Tabla 1 OGUC 4.1.10 (residencial): Zona A sin exigencia para puertas ("---").
    puertasOpacas: null,
    ventanas: 5.8,
  },
  B: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.7,
    puertasOpacas: 1.7,
    ventanas: 3.6,
  },
  C: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.87,
    puertasOpacas: 1.7,
    ventanas: 3.6,
  },
  D: {
    techo: 0.38,
    muro: 0.8,
    pisoVentilado: 0.6,
    puertasOpacas: 1.7,
    ventanas: 3.0,
  },
  E: {
    techo: 0.33,
    muro: 0.6,
    pisoVentilado: 0.6,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  F: {
    techo: 0.28,
    muro: 0.45,
    pisoVentilado: 0.5,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  G: {
    techo: 0.28,
    muro: 0.4,
    pisoVentilado: 0.39,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  H: {
    techo: 0.25,
    muro: 0.3,
    pisoVentilado: 0.32,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  I: {
    techo: 0.25,
    muro: 0.35,
    pisoVentilado: 0.32,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
};

export interface MaterialLayer {
  id: string;
  name: string;
  thicknessMeters: number;
  conductivityLambda: number; // W/mK
  /**
   * Resistencia térmica fija (m²K/W). Si se informa, reemplaza e/λ: se usa
   * para cámaras de aire (ver `resistenciaCamaraAire`) o para productos con
   * R declarada (p. ej. fieltros, membranas con R certificada).
   */
  resistenciaFijaM2KW?: number;
}

/** Sección en paralelo de un elemento heterogéneo (montantes + aislación). */
export interface SeccionTermica {
  /** Fracción de área (0–1); la suma de todas las secciones debe ser 1. */
  fraccion: number;
  /** Capas de la sección; mismo número y orden de capas en todas las secciones. */
  layers: MaterialLayer[];
}

/** Puente térmico lineal (ISO 14683 / NCh 853): ψ [W/mK] × longitud [m]. */
export interface PuenteTermicoLineal {
  nombre: string;
  psiWmK: number;
  longitudM: number;
}

export interface ThermalComplex {
  id: string;
  name: string;
  type: "techo" | "muro" | "pisoVentilado" | "puertasOpacas" | "ventanas";
  layers: MaterialLayer[];
  rsi: number; // Resistencia superficial interior (m2K/W)
  rse: number; // Resistencia superficial exterior (m2K/W)
  /**
   * Elemento heterogéneo (p. ej. tabiquería con montantes): secciones en
   * paralelo. Si se informa, se calcula por el método combinado de ISO 6946
   * (promedio de los límites superior e inferior) y `layers` se ignora.
   */
  secciones?: SeccionTermica[];
  /** Puentes térmicos lineales y área del elemento para sumarlos al U. */
  puentes?: PuenteTermicoLineal[];
  areaM2?: number;
}

export interface ThermalAuditResult {
  isValid: boolean;
  estadoNormativo: "verificar";
  complexResults: Array<{
    id: string;
    type: ThermalComplex["type"];
    rtTotal: number;
    /** U del elemento sin puentes lineales. */
    uValue: number;
    /** U efectivo con puentes térmicos lineales (= uValue si no hay). */
    uEfectivo: number;
    /** null = la tabla oficial no fija exigencia (p. ej. puertas en Zona A). */
    uMaxAllowed: number | null;
    /** Comparación aritmética con el límite de referencia local, no cumplimiento OGUC. */
    cumpleReferencia: boolean;
    isValid: boolean;
    warnings: string[];
    /** Incertidumbre ± del método combinado (m²K/W), si el elemento es heterogéneo. */
    errorRtM2KW?: number;
  }>;
  zonaClimatica: ZonaClimatica;
  globalWarnings: string[];
}

export type FlujoCalor = "horizontal" | "ascendente" | "descendente";

const CAMARA_AIRE: Array<[number, number, number, number]> = [
  // espesor mm, horizontal, ascendente, descendente
  [0, 0, 0, 0],
  [5, 0.11, 0.11, 0.11],
  [7, 0.13, 0.13, 0.13],
  [10, 0.15, 0.15, 0.15],
  [15, 0.17, 0.16, 0.17],
  [25, 0.18, 0.16, 0.19],
  [50, 0.18, 0.16, 0.21],
  [100, 0.18, 0.16, 0.22],
  [300, 0.18, 0.16, 0.23],
];

/**
 * Resistencia térmica (m²K/W) de una cámara de aire sin ventilar — ISO 6946
 * (Tabla 2), base de NCh 853. Espesor en mm (0–300; sobre 300 mm se usa el
 * valor de 300); interpolación lineal entre filas.
 */
export function resistenciaCamaraAire(
  espesorMm: number,
  flujo: FlujoCalor,
): number {
  const col = flujo === "horizontal" ? 1 : flujo === "ascendente" ? 2 : 3;
  if (espesorMm <= 0) return 0;
  if (espesorMm >= 300) return CAMARA_AIRE[CAMARA_AIRE.length - 1][col];
  for (let i = 1; i < CAMARA_AIRE.length; i++) {
    const [e1] = CAMARA_AIRE[i];
    if (espesorMm <= e1) {
      const e0 = CAMARA_AIRE[i - 1][0];
      const r0 = CAMARA_AIRE[i - 1][col];
      const r1 = CAMARA_AIRE[i][col];
      return r0 + ((r1 - r0) * (espesorMm - e0)) / (e1 - e0);
    }
  }
  return CAMARA_AIRE[CAMARA_AIRE.length - 1][col];
}

/** Resistencia de una capa: R fija si existe, si no e / λ. */
export function resistenciaCapa(l: MaterialLayer): number {
  if (l.resistenciaFijaM2KW !== undefined) return l.resistenciaFijaM2KW;
  return l.conductivityLambda > 0
    ? l.thicknessMeters / l.conductivityLambda
    : 0;
}

/**
 * Punto de rocío (°C) por la fórmula de Magnus (a = 17,62; b = 243,12 °C),
 * válida entre −45 y 60 °C.
 */
export function puntoRocioC(tempC: number, humedadRelativaPct: number): number {
  const a = 17.62;
  const b = 243.12;
  const g = Math.log(humedadRelativaPct / 100) + (a * tempC) / (b + tempC);
  return (b * g) / (a - g);
}

export interface RiesgoCondensacion {
  tempSuperficialInteriorC: number;
  puntoRocioC: number;
  margenC: number;
  hayRiesgo: boolean;
}

/**
 * Condensación superficial interior en régimen permanente:
 * θsi = θi − U · Rsi · (θi − θe). Hay riesgo si θsi ≤ punto de rocío del aire
 * interior (condiciones de NCh 853: 19 °C y 75 % HR por defecto).
 */
export function riesgoCondensacionSuperficial(
  uValue: number,
  rsi: number,
  tempExtC: number,
  tempIntC: number = CONDICIONES_INTERIORES.tempIntC,
  humedadRelativaPct: number = CONDICIONES_INTERIORES.humedadRelativaIntPct,
): RiesgoCondensacion {
  const tsi = tempIntC - uValue * rsi * (tempIntC - tempExtC);
  const rocio = puntoRocioC(tempIntC, humedadRelativaPct);
  return {
    tempSuperficialInteriorC: tsi,
    puntoRocioC: rocio,
    margenC: tsi - rocio,
    hayRiesgo: tsi <= rocio,
  };
}

export class ThermalEngine {
  /**
   * Cálculo de Resistencia Térmica Total (Rt) y Transmitancia (U) — NCh 853 / ISO 6946.
   *  - Elemento homogéneo:   Rt = Rsi + Σ(e/λ) + Rse;  U = 1/Rt.
   *  - Elemento heterogéneo (`secciones`): método combinado,
   *      R'T (límite superior) = 1 / Σ(fᵢ / RTᵢ)           — flujo unidireccional por sección
   *      R''T (límite inferior) = Rsi + Σⱼ 1/Σ(fᵢ/Rᵢⱼ) + Rse — capas equivalentes
   *      RT = (R'T + R''T) / 2,  error relativo máx. = (R'T − R''T) / (2 RT).
   *  - Puentes lineales: U efectivo = U + Σ(ψ·L) / A  (ISO 14683).
   */
  public static calculateTransmitance(complex: ThermalComplex): {
    rtTotal: number;
    uValue: number;
    uEfectivo: number;
    errorRtM2KW?: number;
  } {
    let rtTotal: number;
    let errorRtM2KW: number | undefined;

    if (complex.secciones && complex.secciones.length > 0) {
      const secs = complex.secciones;
      const sumF = secs.reduce((a, x) => a + x.fraccion, 0);
      const nCapas = secs[0].layers.length;
      const coherente =
        Math.abs(sumF - 1) < 1e-6 &&
        secs.every((x) => x.layers.length === nCapas);
      if (!coherente) {
        // Datos incoherentes: no se inventa un resultado.
        return { rtTotal: 0, uValue: 0, uEfectivo: 0 };
      }
      const rts = secs.map(
        (x) =>
          complex.rsi +
          x.layers.reduce((a, l) => a + resistenciaCapa(l), 0) +
          complex.rse,
      );
      const rSup = 1 / secs.reduce((a, x, i) => a + x.fraccion / rts[i], 0);
      let rInf = complex.rsi + complex.rse;
      for (let j = 0; j < nCapas; j++) {
        const inv = secs.reduce((a, x) => {
          const r = resistenciaCapa(x.layers[j]);
          return a + (r > 0 ? x.fraccion / r : 0);
        }, 0);
        if (inv > 0) rInf += 1 / inv;
      }
      rtTotal = (rSup + rInf) / 2;
      errorRtM2KW = Math.abs(rSup - rInf) / 2;
    } else {
      const sumR = complex.layers.reduce((a, l) => a + resistenciaCapa(l), 0);
      rtTotal = complex.rsi + sumR + complex.rse;
    }

    const uValue = rtTotal > 0 ? 1 / rtTotal : 0;
    const psiL = (complex.puentes ?? []).reduce(
      (a, p) => a + p.psiWmK * p.longitudM,
      0,
    );
    const uEfectivo =
      complex.areaM2 && complex.areaM2 > 0
        ? uValue + psiL / complex.areaM2
        : uValue;

    return { rtTotal, uValue, uEfectivo, errorRtM2KW };
  }

  public static auditProject(
    complexes: ThermalComplex[],
    zona: ZonaClimatica,
  ): ThermalAuditResult {
    const limits = ZONAS_CLIMATICAS_OGUC[zona];
    const globalWarnings: string[] = [];

    const complexResults = complexes.map((comp) => {
      const { rtTotal, uValue, uEfectivo, errorRtM2KW } =
        this.calculateTransmitance(comp);
      const uMaxAllowed = limits[comp.type];

      const warnings: string[] = [];
      const cumpleReferencia =
        uMaxAllowed === null || uEfectivo <= uMaxAllowed;
      const isValid = false;
      if (comp.type === "ventanas") {
        warnings.push(
          "VERIFICAR_OGUC_4_1_10: para ventanas el Art. 4.1.10 fija un % máximo de superficie vidriada por orientación y U; el límite único usado aquí es solo referencial.",
        );
      } else {
        warnings.push(
          "VERIFICAR_OGUC_4_1_10: límite de la Tabla 1 del Art. 4.1.10 (uso residencial, DS N°15/2024); la acreditación de cumplimiento la firma el profesional responsable.",
        );
      }
      if (uMaxAllowed === null) {
        warnings.push(
          `SIN_EXIGENCIA: la Tabla 1 no fija U máximo para ${comp.type} en Zona ${zona}.`,
        );
      }

      if (!cumpleReferencia && uMaxAllowed !== null) {
        warnings.push(
          `REFERENCIA_EXCEDIDA: U${uEfectivo !== uValue ? " efectivo (con puentes térmicos)" : ""} (${uEfectivo.toFixed(2)} W/m²K) supera el límite de referencia ${uMaxAllowed.toFixed(2)} W/m²K para Zona ${zona}.`,
        );
      }
      if (
        comp.secciones &&
        errorRtM2KW !== undefined &&
        rtTotal > 0 &&
        errorRtM2KW / rtTotal > 0.1
      ) {
        warnings.push(
          `El método combinado (ISO 6946) tiene una incertidumbre de ±${((errorRtM2KW / rtTotal) * 100).toFixed(0)} % en Rt: la relación entre límites supera la admisible; use cálculo numérico (ISO 10211).`,
        );
      }
      if (comp.puentes?.length && !(comp.areaM2 && comp.areaM2 > 0)) {
        warnings.push(
          "Se declararon puentes térmicos lineales pero no el área del elemento: no se sumaron al U.",
        );
      }

      return {
        id: comp.id,
        type: comp.type,
        rtTotal,
        uValue,
        uEfectivo,
        uMaxAllowed,
        isValid,
        cumpleReferencia,
        warnings,
        errorRtM2KW,
      };
    });

    globalWarnings.push(
      "VERIFICAR_OGUC_4_1_10: el motor muestra una comparación de referencia y no acredita cumplimiento del DS N°15/2024.",
    );

    return {
      isValid: false,
      estadoNormativo: "verificar",
      complexResults,
      zonaClimatica: zona,
      globalWarnings,
    };
  }
}
