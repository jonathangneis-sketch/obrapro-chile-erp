/**
 * Pure validators — Módulo Térmico
 * Normativa: NCh 853, Resolución Exenta MINVU N°1636/2019, PDA
 * Sin efectos secundarios. Sin imports de React ni estado.
 *
 * Algoritmos implementados:
 *   1. RT homogéneo  — NCh 853 Ec. 1: RT = RSi + Σ(e/λ) + RSe
 *   2. RT heterogéneo — Método paralelo: U_eq = Σ(fi × Ui) donde Ui = 1/(RSi + e/λ + RSe)
 *   3. Auditoría de superficie vidriada — Res. 1636 por orientación y zona
 */

import { zonasTermicas, conductividadMateriales } from "@/lib/data/thermalData";
import type {
  ZonaTermicaLetra,
  TipoElemento,
  OrientacionFachada,
  CapaHomogenea,
  SeccionHeterogenea,
  ElementoTermico,
  ElementoTermicoResult,
  VidriazaFachadaResult,
  ThermalNetworkResult,
} from "./types";

// ── Constantes normativas NCh 853 ────────────────────────────────────────────

/** Resistencias superficiales — NCh 853 Tabla 1 / ISO 6946 */
const RSI: Record<TipoElemento, number> = {
  MURO: 0.13, // flujo horizontal
  TECHO: 0.1, // flujo ascendente
  PISO: 0.17, // flujo descendente
  VENTANA: 0.13, // horizontal (mismo que muro)
};
const RSE = 0.04; // m²K/W — exterior (viento estándar)

// ── Exigencias Art. 4.1.10 OGUC — DS N°15/2024 MINVU ─────────────────────────
// Zonas A–I (9 zonas). Valores en W/m²K.
// Fuente: DS N°15/2024 MINVU (D.O. 27-may-2024, vigente desde 28-nov-2025),
// que reemplazó la Res. Exenta N°1636/2019 citada aquí anteriormente.
// techo/muro/pisoVentilado verificados 2026-07-17 contra la presentación
// oficial MINVU "Actualización Art.4.1.10 OGUC" — coinciden exactamente con
// @/lib/engines/thermal.ts (ZONAS_CLIMATICAS_OGUC), fuente ya corregida en
// esta misma auditoría. Antes de esta corrección, este archivo usaba los
// valores de muro de la Res.1636/2019 (derogada), hasta ~2-3x más laxos que
// los vigentes (ej. Zona D: 1.7 W/m²K [2019] vs 0.6 W/m²K [vigente]).
//
// uVentanaMax / vidriadoXPct: NO re-verificados contra la matriz vigente —
// DS N°15/2024 reemplazó el "U máximo único de ventana" por una matriz de
// % de superficie vidriada por orientación (Norte/Oriente-Poniente/Sur/OGT)
// vs. U de la ventana, con 12 columnas de U por zona. Estos campos siguen
// siendo la aproximación anterior (Res.1636/2019) y requieren una revisión
// separada contra la matriz oficial antes de usarse en un proyecto real.

interface ExigenciaZona {
  techo: number;
  muro: number;
  pisoVentilado: number;
  uVentanaMax: number; // U máxima admisible de la unidad vidriada
  vidriadoNortePct: number; // % máximo de muro norte que puede ser ventana
  vidriadoSurPct: number;
  vidriadoOPPct: number; // Oriente/Poniente
  vidriadoGlobalPct: number;
}

const EXIGENCIAS_RES1636: Record<ZonaTermicaLetra, ExigenciaZona> = {
  A: {
    techo: 0.84,
    muro: 2.1,
    pisoVentilado: 3.6,
    uVentanaMax: 6.0,
    vidriadoNortePct: 70,
    vidriadoSurPct: 50,
    vidriadoOPPct: 50,
    vidriadoGlobalPct: 50,
  },
  B: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.7,
    uVentanaMax: 5.8,
    vidriadoNortePct: 60,
    vidriadoSurPct: 40,
    vidriadoOPPct: 40,
    vidriadoGlobalPct: 40,
  },
  C: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.87,
    uVentanaMax: 3.6,
    vidriadoNortePct: 55,
    vidriadoSurPct: 35,
    vidriadoOPPct: 35,
    vidriadoGlobalPct: 30,
  },
  D: {
    techo: 0.38,
    muro: 0.6,
    pisoVentilado: 0.6,
    uVentanaMax: 3.0,
    vidriadoNortePct: 50,
    vidriadoSurPct: 28,
    vidriadoOPPct: 30,
    vidriadoGlobalPct: 25,
  },
  E: {
    techo: 0.33,
    muro: 0.6,
    pisoVentilado: 0.6,
    uVentanaMax: 2.4,
    vidriadoNortePct: 45,
    vidriadoSurPct: 22,
    vidriadoOPPct: 25,
    vidriadoGlobalPct: 20,
  },
  F: {
    techo: 0.28,
    muro: 0.45,
    pisoVentilado: 0.5,
    uVentanaMax: 2.4,
    vidriadoNortePct: 40,
    vidriadoSurPct: 20,
    vidriadoOPPct: 22,
    vidriadoGlobalPct: 20,
  },
  G: {
    techo: 0.28,
    muro: 0.4,
    pisoVentilado: 0.39,
    uVentanaMax: 2.4,
    vidriadoNortePct: 35,
    vidriadoSurPct: 15,
    vidriadoOPPct: 20,
    vidriadoGlobalPct: 15,
  },
  H: {
    techo: 0.25,
    muro: 0.3,
    pisoVentilado: 0.32,
    uVentanaMax: 2.0,
    vidriadoNortePct: 30,
    vidriadoSurPct: 12,
    vidriadoOPPct: 15,
    vidriadoGlobalPct: 12,
  },
  I: {
    techo: 0.25,
    muro: 0.35,
    pisoVentilado: 0.32,
    uVentanaMax: 1.8,
    vidriadoNortePct: 25,
    vidriadoSurPct: 10,
    vidriadoOPPct: 12,
    vidriadoGlobalPct: 10,
  },
};

/**
 * PDA (Plan de Descontaminación Atmosférica) — comunas con exigencias más estrictas.
 * En zonas PDA, muro y techo adoptan los valores de una zona más estricta.
 * Fuente: DS N°20/2013 MMA + planes PDA vigentes 2024.
 */
const COMUNAS_PDA = new Set([
  "Temuco",
  "Padre Las Casas",
  "Lautaro",
  "Freire",
  "Vilcún",
  "Osorno",
  "San Pablo",
  "Puyehue",
  "Puerto Octay",
  "Los Ángeles",
  "San Carlos de Purén",
  "Chillán",
  "Chillán Viejo",
  "Coyhaique",
  "Lago Verde",
  "Aysén",
  "Talca",
  "Maule",
]);

// Orden de zonas para "un nivel más estricto" en PDA
const ZONA_SIGUIENTE: Record<ZonaTermicaLetra, ZonaTermicaLetra> = {
  A: "B",
  B: "C",
  C: "D",
  D: "E",
  E: "F",
  F: "G",
  G: "H",
  H: "I",
  I: "I",
};

// ── Lookup de zona desde comuna ──────────────────────────────────────────────

/**
 * Retorna la zona térmica (A–I) y el flag PDA para una comuna dada.
 * Si la comuna no está en el catálogo, retorna zona D (Santiago, conservador).
 */
export function getZonaFromComuna(comuna: string): {
  zona: ZonaTermicaLetra;
  isPDA: boolean;
} {
  const entry = zonasTermicas.find(
    (z) => z.comuna.toLowerCase() === comuna.toLowerCase(),
  );
  const isPDA = COMUNAS_PDA.has(comuna);
  return {
    zona: (entry?.zonaPDA as ZonaTermicaLetra) ?? "D",
    isPDA,
  };
}

// ── Obtener exigencias según zona y PDA ─────────────────────────────────────

export function getExigencias(
  zona: ZonaTermicaLetra,
  isPDA: boolean,
): ExigenciaZona {
  if (!isPDA) return EXIGENCIAS_RES1636[zona];
  // PDA: aplicar una zona más estricta solo en muro y techo
  const base = EXIGENCIAS_RES1636[zona];
  const pdaRef = EXIGENCIAS_RES1636[ZONA_SIGUIENTE[zona]];
  return {
    ...base,
    techo: Math.min(base.techo, pdaRef.techo),
    muro: Math.min(base.muro, pdaRef.muro),
  };
}

// ── U exigida por tipo de elemento ──────────────────────────────────────────

export function getUExigida(
  tipo: TipoElemento,
  zona: ZonaTermicaLetra,
  isPDA: boolean,
): number {
  const ex = getExigencias(zona, isPDA);
  switch (tipo) {
    case "TECHO":
      return ex.techo;
    case "MURO":
      return ex.muro;
    case "PISO":
      return ex.pisoVentilado;
    case "VENTANA":
      return ex.uVentanaMax;
  }
}

// ── Cálculo RT homogéneo — NCh 853 Ec. 1 ───────────────────────────────────

/**
 * RT = RSi + Σ(ei / λi) + RSe
 * U = 1 / RT
 *
 * Las capas están en serie (flujo de calor atraviesa cada una secuencialmente).
 */
export function calcRT_homogeneo(
  capas: CapaHomogenea[],
  RSi: number,
  RSe: number,
): { rtM2KW: number; uWm2K: number } {
  const sumR = capas.reduce((acc, c) => {
    if (c.lambdaWmK <= 0 || c.espesormM <= 0) return acc;
    return acc + c.espesormM / c.lambdaWmK;
  }, 0);
  const rtM2KW = RSi + sumR + RSe;
  const uWm2K = rtM2KW > 0 ? 1 / rtM2KW : 0;
  return { rtM2KW: Number(rtM2KW.toFixed(4)), uWm2K: Number(uWm2K.toFixed(4)) };
}

// ── Cálculo RT heterogéneo — método paralelo NCh 853 ───────────────────────

/**
 * Método de conductancias en paralelo (secciones lado a lado en el mismo plano).
 *
 * Para cada sección s con fracción de superficie fs:
 *   Us = 1 / (RSi + es/λs + RSe)
 *
 * Transmitancia equivalente ponderada:
 *   U_eq = Σ(fs × Us)
 *
 * RT equivalente:
 *   RT_eq = 1 / U_eq
 *
 * Aplicación típica: tabiquería de madera (15% pilares, 85% lana mineral).
 */
export function calcRT_heterogeneo(
  secciones: SeccionHeterogenea[],
  RSi: number,
  RSe: number,
): { rtM2KW: number; uWm2K: number } {
  const sumFractions = secciones.reduce((s, c) => s + c.fraccion, 0);

  const uEq = secciones.reduce((acc, s) => {
    if (s.lambdaWmK <= 0 || s.espesormM <= 0 || s.fraccion <= 0) return acc;
    const rCapa = s.espesormM / s.lambdaWmK;
    const uSec = 1 / (RSi + rCapa + RSe);
    return acc + s.fraccion * uSec;
  }, 0);

  if (Math.abs(sumFractions - 1) > 0.01 || uEq <= 0) {
    // Las fracciones no suman 1 o no hay secciones válidas → resultado inválido
    return { rtM2KW: 0, uWm2K: 0 };
  }

  const rtM2KW = 1 / uEq;
  return { rtM2KW: Number(rtM2KW.toFixed(4)), uWm2K: Number(uEq.toFixed(4)) };
}

// ── Auditoría de un elemento constructivo ───────────────────────────────────

export function auditElemento(
  el: ElementoTermico,
  zona: ZonaTermicaLetra,
  isPDA: boolean,
): ElementoTermicoResult {
  const tw: string[] = [];
  const uExigidoWm2K = getUExigida(el.tipo, zona, isPDA);
  const RSi = RSI[el.tipo];

  let rtM2KW = 0;
  let uCalculadoWm2K = 0;

  if (el.tipo === "VENTANA" && el.uVentanaDirectaWm2K !== undefined) {
    // Ventana: U viene del catálogo de producto
    uCalculadoWm2K = el.uVentanaDirectaWm2K;
    rtM2KW = uCalculadoWm2K > 0 ? 1 / uCalculadoWm2K : 0;
  } else if (el.solucion === "HOMOGENEA" && el.capas && el.capas.length > 0) {
    const r = calcRT_homogeneo(el.capas, RSi, RSE);
    rtM2KW = r.rtM2KW;
    uCalculadoWm2K = r.uWm2K;

    if (el.capas.some((c) => c.lambdaWmK <= 0 || c.espesormM <= 0))
      tw.push(
        "DATOS_INCOMPLETOS: Una o más capas tienen espesor o conductividad = 0.",
      );
  } else if (
    el.solucion === "HETEROGENEA" &&
    el.secciones &&
    el.secciones.length > 0
  ) {
    const sumF = el.secciones.reduce((s, c) => s + c.fraccion, 0);
    if (Math.abs(sumF - 1) > 0.01)
      tw.push(
        `FRACCIONES_INVALIDAS: Las fracciones suman ${sumF.toFixed(3)} ≠ 1.00. Verificar porcentajes de secciones.`,
      );

    const r = calcRT_heterogeneo(el.secciones, RSi, RSE);
    rtM2KW = r.rtM2KW;
    uCalculadoWm2K = r.uWm2K;

    if (uCalculadoWm2K === 0)
      tw.push(
        "CALCULO_INVALIDO: No se pudo calcular U equivalente heterogéneo. Revisar datos de secciones.",
      );
  } else {
    tw.push(
      "SIN_DATOS_CONSTRUCTIVOS: Agregar capas (homogéneo) o secciones (heterogéneo) para calcular U.",
    );
  }

  const eficienciaPct =
    uExigidoWm2K > 0 && uCalculadoWm2K > 0
      ? (uExigidoWm2K / uCalculadoWm2K) * 100
      : 0;

  const cumple = uCalculadoWm2K > 0 && uCalculadoWm2K <= uExigidoWm2K;

  if (!cumple && uCalculadoWm2K > 0) {
    const pdaTag = isPDA ? " (PDA)" : "";
    tw.push(
      `INFRACCIÓN Res. 1636${pdaTag} Art. U: ${el.nombre} — U calculada ${uCalculadoWm2K.toFixed(3)} W/m²K > U_exigida ${uExigidoWm2K.toFixed(3)} W/m²K (Zona ${zona}). Eficiencia: ${eficienciaPct.toFixed(0)}%.`,
    );
  }

  return {
    elemento: el,
    rtM2KW,
    uCalculadoWm2K,
    uExigidoWm2K,
    eficienciaPct: Number(eficienciaPct.toFixed(1)),
    cumple,
    warnings: tw,
  };
}

// ── Auditoría de superficie vidriada ─────────────────────────────────────────

/**
 * Para cada orientación con ventanas, verifica:
 * 1. % de superficie vidriada respecto al muro total ≤ límite de la zona
 * 2. U promedio ponderada de ventanas ≤ U_ventana_max de la zona
 */
export function auditVidriazo(
  elementos: ElementoTermico[],
  zona: ZonaTermicaLetra,
  isPDA: boolean,
): VidriazaFachadaResult[] {
  const ex = getExigencias(zona, isPDA);

  const PCTS: Record<OrientacionFachada, number> = {
    NORTE: ex.vidriadoNortePct,
    SUR: ex.vidriadoSurPct,
    ORIENTE_PONIENTE: ex.vidriadoOPPct,
    GLOBAL: ex.vidriadoGlobalPct,
  };

  const orientaciones: OrientacionFachada[] = [
    "NORTE",
    "SUR",
    "ORIENTE_PONIENTE",
    "GLOBAL",
  ];
  const results: VidriazaFachadaResult[] = [];

  for (const orientacion of orientaciones) {
    const muros = elementos.filter(
      (e) =>
        e.tipo === "MURO" &&
        (e.orientacion === orientacion || e.orientacion === undefined),
    );
    const ventanas = elementos.filter(
      (e) =>
        e.tipo === "VENTANA" &&
        (e.orientacion === orientacion || e.orientacion === undefined),
    );

    if (muros.length === 0 && ventanas.length === 0) continue;

    const superficieMuroM2 = muros.reduce((s, e) => s + e.superficieM2, 0);
    const superficieVentanasM2 = ventanas.reduce(
      (s, e) => s + e.superficieM2,
      0,
    );
    const porcentajeReal =
      superficieMuroM2 > 0
        ? (superficieVentanasM2 / (superficieMuroM2 + superficieVentanasM2)) *
          100
        : 0;
    const porcentajeMaximoPct = PCTS[orientacion];

    // U promedio ponderada de ventanas
    const pesoTotal = ventanas.reduce((s, e) => s + e.superficieM2, 0);
    const uVentanaPromedio =
      pesoTotal > 0
        ? ventanas.reduce(
            (s, e) => s + (e.uVentanaDirectaWm2K ?? 5.8) * e.superficieM2,
            0,
          ) / pesoTotal
        : 0;
    const uVentanaMaximaZona = ex.uVentanaMax;

    const tw: string[] = [];
    const cumplePorcentaje = porcentajeReal <= porcentajeMaximoPct;
    const cumpleU = pesoTotal === 0 || uVentanaPromedio <= uVentanaMaximaZona;

    if (!cumplePorcentaje && superficieVentanasM2 > 0) {
      tw.push(
        `VIDRIADO_EXCEDIDO Res. 1636: Fachada ${orientacion} — ${porcentajeReal.toFixed(1)}% > ${porcentajeMaximoPct}% permitido (Zona ${zona}). Reducir superficie vidriada.`,
      );
    }
    if (!cumpleU && pesoTotal > 0) {
      tw.push(
        `U_VENTANA_EXCEDIDA Res. 1636: Fachada ${orientacion} — U_prom ${uVentanaPromedio.toFixed(2)} W/m²K > ${uVentanaMaximaZona} W/m²K (Zona ${zona}). Usar DVH o Low-E.`,
      );
    }

    results.push({
      orientacion,
      superficieMuroM2: Number(superficieMuroM2.toFixed(2)),
      superficieVentanasM2: Number(superficieVentanasM2.toFixed(2)),
      porcentajeReal: Number(porcentajeReal.toFixed(1)),
      porcentajeMaximoPct,
      uVentanaPromedio: Number(uVentanaPromedio.toFixed(3)),
      uVentanaMaximaZona,
      cumplePorcentaje,
      cumpleU,
      cumple: cumplePorcentaje && cumpleU,
      warnings: tw,
    });
  }

  return results;
}

// ── Auditoría red térmica completa ────────────────────────────────────────────

export function auditThermalNetwork(
  elementos: ElementoTermico[],
  zona: ZonaTermicaLetra,
  isPDA: boolean,
  comuna = "",
): ThermalNetworkResult {
  const warnings: string[] = [];

  const elementosResultados = elementos
    .filter((el) => el.superficieM2 > 0)
    .map((el) => auditElemento(el, zona, isPDA));

  const vidriazoPorFachada = auditVidriazo(elementos, zona, isPDA);

  const allElementsValid = elementosResultados.every((r) => r.cumple);
  const allVidriazosValid = vidriazoPorFachada.every((r) => r.cumple);
  const isValid = allElementsValid && allVidriazosValid;

  if (!allElementsValid) {
    const failing = elementosResultados
      .filter((r) => !r.cumple)
      .map((r) => r.elemento.nombre);
    warnings.push(
      `INCUMPLIMIENTO Res. 1636: ${failing.length} elemento(s) no cumplen exigencia U — ${failing.join(", ")}.`,
    );
  }
  if (!allVidriazosValid) {
    warnings.push(
      "INCUMPLIMIENTO Res. 1636: Superficie vidriada excede límites en al menos una fachada.",
    );
  }
  if (isPDA) {
    warnings.push(
      `ZONA PDA: ${comuna || "Esta comuna"} aplica PDA — exigencias de muro y techo son una zona más estrictas.`,
    );
  }

  return {
    zonaTermica: zona,
    comuna,
    isPDA,
    elementosResultados,
    vidriazoPorFachada,
    isValid,
    warnings,
  };
}

// ── Helper: búsqueda de material en catálogo ─────────────────────────────────

export function findLambda(nombreMaterial: string): number | null {
  const m = conductividadMateriales.find((c) =>
    c.nombre.toLowerCase().includes(nombreMaterial.toLowerCase()),
  );
  return m?.lambdaWmK ?? null;
}
