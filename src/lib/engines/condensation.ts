/**
 * MOTOR DE CONDENSACIÓN INTERSTICIAL — NCh 1973 / NCh 853:2021
 * Método de Glaser simplificado con Fórmula de Magnus
 * Referencia: NCh 1973:2014, Art. 4.1.10 OGUC, Res. Exenta MINVU N°1636
 */

import {
  conductividadMateriales,
  resistenciasSuperficiales,
} from "@/lib/data/thermalData";

export interface MaterialLayerC {
  id: string;
  nombre: string;
  espesorM: number;
  lambda: number; // W/(m·K) — conductividad térmica
  mu: number; // Resistencia a la difusión de vapor (adimensional)
  // mu típicos: hormigón=80, ladrillo=10, EPS=60, lana vidrio=1, yeso=8, madera=50
}

export interface CondensationResult {
  layerResults: LayerCondResult[];
  hasCondensationRisk: boolean;
  requiresVaporBarrier: boolean;
  criticalLayerName: string | null;
  uValue: number; // W/(m²K)
  rtTotal: number; // m²K/W
  warnings: string[];
  /** Datos para gráfico de curvas Pv_sat vs Pv_real por capa */
  chartData: ChartPoint[];
  /** Temperatura interior usada en el cálculo */
  tInterior: number;
  /** Temperatura exterior usada en el cálculo */
  tExterior: number;
}

export interface LayerCondResult {
  layerName: string;
  tempC: number; // Temperatura en la interfaz (°C)
  pvSat: number; // Presión de saturación (Pa) — Magnus
  pvActual: number; // Presión de vapor real (Pa)
  hasCondensation: boolean;
  sdThickness: number; // Espesor de aire equivalente Sd = mu * e (m)
  /** Posición normalizada 0→1 (para gráfico de curvas Pv_sat vs Pv_real) */
  posNorm: number;
}

/** Punto de datos para gráfico de curvas de condensación */
export interface ChartPoint {
  label: string;
  pvSat: number;
  pvActual: number;
  tempC: number;
  hasCondensation: boolean;
}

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

// Se deriva del mismo catálogo que usa thermal.ts para evitar resistencias distintas.
export const RSI_DEFAULT = {
  muro: resistenciaSuperficial("horizontal").Rsi,
  techo: resistenciaSuperficial("ascendente").Rsi,
  piso: resistenciaSuperficial("descendente").Rsi,
};
export const RSE_DEFAULT = resistenciaSuperficial("horizontal").Rse;

/**
 * Presión de vapor de saturación según Magnus (ASHRAE / NCh 1973)
 * Psat(T) = 610.5 · exp(17.27·T / (237.3 + T))   [Pa]
 * Válida para T entre -40°C y +60°C
 */
export function pvSaturacion(tempC: number): number {
  return 610.5 * Math.exp((17.27 * tempC) / (237.3 + tempC));
}

/**
 * Inversa de Magnus: temperatura a la que el vapor satura a la presión dada.
 * Despejando T de Psat(T) = 610.5·exp(17.27·T/(237.3+T)):
 *   T = 237.3·ln(P/610.5) / (17.27 − ln(P/610.5))
 * Es el punto de rocío cuando se le pasa la presión de vapor real.
 */
export function temperaturaRocio(pvPa: number): number {
  if (pvPa <= 0) return -60;
  const ln = Math.log(pvPa / 610.5);
  return (237.3 * ln) / (17.27 - ln);
}

// ── Condensación SUPERFICIAL (ISO 13788) ─────────────────────────────────────

/**
 * Umbral de humedad relativa en la superficie interior por encima del cual
 * prolifera moho. ISO 13788 usa 80 % como criterio de diseño: no es que
 * "gotee" agua (eso ocurre al 100 %), sino que a partir de 0,80 el material
 * sostiene crecimiento fúngico. Por eso la exigencia de condensación
 * superficial es, en la práctica, una exigencia contra el moho.
 */
export const HR_SUPERFICIAL_CRITICA = 0.8;

export interface CondensacionSuperficialResult {
  /** Factor de temperatura real del elemento: fRsi = 1 − U·Rsi. */
  fRsi: number;
  /** Factor mínimo exigido para no superar el 80 % de HR superficial. */
  fRsiMin: number;
  /** true cuando fRsi ≥ fRsiMin (el elemento cumple). */
  cumple: boolean;
  /** Temperatura de la superficie interior del elemento (°C). */
  tSuperficial: number;
  /** Temperatura superficial mínima admisible para no superar HR 80 % (°C). */
  tSuperficialMin: number;
  /** Punto de rocío del aire interior (°C) — condensación visible bajo este valor. */
  tRocio: number;
  /** Holgura del elemento respecto al mínimo (fRsi − fRsiMin). */
  margen: number;
}

/**
 * Verificación de condensación SUPERFICIAL por el método del factor de
 * temperatura fRsi (ISO 13788), con parámetros de diseño de NCh 1019.
 *
 * ── Por qué existe (07-ago-2026) ────────────────────────────────────────────
 * La Reglamentación Térmica vigente desde el 28-nov-2025 (art. 4.1.10 OGUC)
 * exige verificar que no exista riesgo de condensación **superficial e
 * intersticial** en muros perimetrales, techumbre y piso ventilado. Este motor
 * sólo resolvía la intersticial (Glaser). La superficial es la que produce el
 * moho visible en esquinas y encuentros, y es la patología que más reclamos
 * genera en vivienda.
 *
 * ── Método ──────────────────────────────────────────────────────────────────
 *   fRsi     = (θsi − θe) / (θi − θe) = 1 − U·Rsi   (elemento plano)
 *   fRsi,min = (θsi,min − θe) / (θi − θe)
 * donde θsi,min es la temperatura a la que el aire interior alcanzaría el 80 %
 * de HR sobre la superficie. Se cumple cuando fRsi ≥ fRsi,min.
 *
 * ⚠ ALCANCE — leer antes de usar el resultado como cumplimiento normativo:
 * esto verifica el elemento PLANO. La norma exige además incluir los puentes
 * térmicos (encuentros muro-losa, pilares, antepechos), cuyo fRsi es SIEMPRE
 * menor que el del paño plano y NO puede derivarse de U: requiere modelación
 * numérica 2D/3D del detalle constructivo (ISO 10211). Esa parte no está
 * implementada y no se estima con un factor inventado — un número sin base
 * normativa daría una falsa sensación de cumplimiento. Por eso el resultado
 * debe presentarse en la UI como "paño plano", no como verificación completa.
 *
 * @param uValue     Transmitancia del elemento (W/m²K)
 * @param tipoElemento muro | techo | piso (fija el Rsi según NCh 853:2021)
 * @param tInterior  Temperatura interior de diseño (°C)
 * @param tExterior  Temperatura exterior de diseño (°C)
 * @param hrInterior Humedad relativa interior (0–1)
 */
export function calcularCondensacionSuperficial(
  uValue: number,
  tipoElemento: "muro" | "techo" | "piso",
  tInterior = 20,
  tExterior = 5,
  hrInterior = 0.65,
): CondensacionSuperficialResult {
  const rsi = RSI_DEFAULT[tipoElemento];
  const deltaT = tInterior - tExterior;

  // Factor real del elemento plano.
  const fRsi = 1 - uValue * rsi;
  const tSuperficial = tExterior + fRsi * deltaT;

  // Presión de vapor del aire interior y temperatura a la que alcanzaría
  // HR_SUPERFICIAL_CRITICA sobre la superficie.
  const pvInterior = hrInterior * pvSaturacion(tInterior);
  const pvSatMinima = pvInterior / HR_SUPERFICIAL_CRITICA;
  const tSuperficialMin = temperaturaRocio(pvSatMinima);

  // Si no hay salto térmico el factor no está definido; se considera cumplido
  // (no hay gradiente que produzca condensación).
  const fRsiMin = deltaT > 0 ? (tSuperficialMin - tExterior) / deltaT : 0;

  return {
    fRsi,
    fRsiMin,
    cumple: fRsi >= fRsiMin,
    tSuperficial,
    tSuperficialMin,
    tRocio: temperaturaRocio(pvInterior),
    margen: fRsi - fRsiMin,
  };
}

/**
 * Temperatura en la interfaz de la capa k, interpolando linealmente
 * desde T_interior a T_exterior según la resistencia acumulada.
 */
export function tempInterface(
  tInt: number,
  tExt: number,
  rAcum: number,
  rTotal: number,
): number {
  if (rTotal <= 0) return tInt;
  return tInt - (rAcum / rTotal) * (tInt - tExt);
}

/**
 * Cálculo completo de condensación intersticial (Glaser simplificado)
 *
 * @param layers       Capas de dentro hacia afuera
 * @param tipoElemento Tipo de elemento (muro | techo | piso)
 * @param tInterior    Temperatura interior (°C), default 20
 * @param tExterior    Temperatura exterior diseño (°C)
 * @param hrInterior   Humedad relativa interior (0–1), default 0.65
 * @param hrExterior   Humedad relativa exterior (0–1), default 0.80
 */
export function calcularCondensacion(
  layers: MaterialLayerC[],
  tipoElemento: "muro" | "techo" | "piso",
  tInterior = 20,
  tExterior = 5,
  hrInterior = 0.65,
  hrExterior = 0.8,
): CondensationResult {
  if (layers.length === 0) {
    return {
      layerResults: [],
      hasCondensationRisk: false,
      requiresVaporBarrier: false,
      criticalLayerName: null,
      uValue: 0,
      rtTotal: 0,
      warnings: ["Sin capas definidas"],
      chartData: [],
      tInterior,
      tExterior,
    };
  }

  const rsi = RSI_DEFAULT[tipoElemento];
  const rse = RSE_DEFAULT;

  // Resistencia total
  const sumRcapas = layers.reduce(
    (s, l) => s + (l.lambda > 0 ? l.espesorM / l.lambda : 0),
    0,
  );
  const rtTotal = rsi + sumRcapas + rse;
  const uValue = rtTotal > 0 ? 1 / rtTotal : 0;

  // Presiones de vapor de saturación en superficie interior y exterior
  const pvSatInt = pvSaturacion(tInterior);
  const pvSatExt = pvSaturacion(tExterior);

  // Presiones de vapor reales
  const pvInt = hrInterior * pvSatInt;
  const pvExt = hrExterior * pvSatExt;

  // Sd total (resistencia al vapor total)
  const sdTotal = layers.reduce((s, l) => s + l.mu * l.espesorM, 0);

  // Recorrer interfaces (después de cada capa)
  const layerResults: LayerCondResult[] = [];
  let rAcum = rsi;
  let sdAcum = 0;
  let hasCondensationRisk = false;
  let criticalLayerName: string | null = null;
  const warnings: string[] = [];

  for (const layer of layers) {
    const rCapa = layer.lambda > 0 ? layer.espesorM / layer.lambda : 0;
    rAcum += rCapa;
    sdAcum += layer.mu * layer.espesorM;

    const tempC = tempInterface(tInterior, tExterior, rAcum, rtTotal);
    const pvSat = pvSaturacion(tempC);
    // Presión de vapor real en esta interfaz (interpolación lineal por Sd)
    const pvActual =
      sdTotal > 0 ? pvInt - (sdAcum / sdTotal) * (pvInt - pvExt) : pvInt;

    const hasCondensation = pvActual > pvSat;
    if (hasCondensation) {
      hasCondensationRisk = true;
      if (!criticalLayerName) criticalLayerName = layer.nombre;
      warnings.push(
        `CONDENSACIÓN EN "${layer.nombre}": Pv real (${pvActual.toFixed(0)} Pa) > Pv sat (${pvSat.toFixed(0)} Pa) a ${tempC.toFixed(1)}°C`,
      );
    }

    // Posición normalizada para gráfico (0 = interior, 1 = exterior)
    const posNorm = rtTotal > 0 ? rAcum / rtTotal : 0;

    layerResults.push({
      layerName: layer.nombre,
      tempC,
      pvSat,
      pvActual,
      hasCondensation,
      sdThickness: layer.mu * layer.espesorM,
      posNorm,
    });
  }

  const requiresVaporBarrier = hasCondensationRisk;
  if (requiresVaporBarrier) {
    warnings.push(
      "⚠ BARRERA DE VAPOR requerida: instalar polietileno 200μ (Sd ≥ 20 m) en el lado caliente del punto crítico. Ref: NCh 1973:2014 Art. 6.2.",
    );
  }

  // Datos para gráfico de curvas (incluyendo puntos interior y exterior)
  const chartData: ChartPoint[] = [
    {
      label: "Superficie interior",
      pvSat: pvSaturacion(tInterior),
      pvActual: pvInt,
      tempC: tInterior,
      hasCondensation: false,
    },
    ...layerResults.map((r) => ({
      label: r.layerName,
      pvSat: r.pvSat,
      pvActual: r.pvActual,
      tempC: r.tempC,
      hasCondensation: r.hasCondensation,
    })),
    {
      label: "Superficie exterior",
      pvSat: pvSaturacion(tExterior),
      pvActual: pvExt,
      tempC: tExterior,
      hasCondensation: false,
    },
  ];

  return {
    layerResults,
    hasCondensationRisk,
    requiresVaporBarrier,
    criticalLayerName,
    uValue,
    rtTotal,
    warnings,
    chartData,
    tInterior,
    tExterior,
  };
}

// Catálogo de materiales con resistencia al vapor (mu)
/** Catálogo compartido: λ viene de la misma fuente que Memoria Térmica; μ es dato típico no universal. */
export const MATERIALES_CONDENSA = conductividadMateriales.flatMap(
  (material) =>
    material.muDifusionVapor === undefined
      ? []
      : [
          {
            nombre: material.nombre,
            lambda: material.lambdaWmK,
            mu: material.muDifusionVapor,
          },
        ],
);
