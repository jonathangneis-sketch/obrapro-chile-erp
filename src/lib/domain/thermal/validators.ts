/**
 * Pure validators — Módulo Térmico
 * Métodos: NCh 853; los límites locales son referencias históricas sin cotejo DS N°15/2024.
 * Sin efectos secundarios. Sin imports de React ni estado.
 *
 * Algoritmos implementados:
 *   1. RT homogéneo  — NCh 853 Ec. 1: RT = RSi + Σ(e/λ) + RSe
 *   2. RT heterogéneo — Método paralelo: U_eq = Σ(fi × Ui) donde Ui = 1/(RSi + e/λ + RSe)
 *   3. Comparación indicativa de superficie vidriada — referencias históricas
 */

import { zonasTermicas, conductividadMateriales } from "@/lib/data/thermalData";
import { ZONAS_CLIMATICAS_OGUC } from "@/lib/engines/thermal";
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

// ── Referencias locales por zona (no certifican OGUC vigente) ───────────────
// Se conservan para comparación de diseño, pero no se han cotejado con la
// imagen de la tabla oficial del DS N°15/2024. No emitir CUMPLE/NO CUMPLE.
//
// uVentanaMax / vidriadoXPct: NO verificados contra la matriz vigente —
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

const VIDRIADO_REFERENCIA: Record<
  ZonaTermicaLetra,
  Omit<ExigenciaZona, "techo" | "muro" | "pisoVentilado">
> = {
  A: {
    uVentanaMax: 6.0,
    vidriadoNortePct: 70,
    vidriadoSurPct: 50,
    vidriadoOPPct: 50,
    vidriadoGlobalPct: 50,
  },
  B: {
    uVentanaMax: 5.8,
    vidriadoNortePct: 60,
    vidriadoSurPct: 40,
    vidriadoOPPct: 40,
    vidriadoGlobalPct: 40,
  },
  C: {
    uVentanaMax: 3.6,
    vidriadoNortePct: 55,
    vidriadoSurPct: 35,
    vidriadoOPPct: 35,
    vidriadoGlobalPct: 30,
  },
  D: {
    uVentanaMax: 3.0,
    vidriadoNortePct: 50,
    vidriadoSurPct: 28,
    vidriadoOPPct: 30,
    vidriadoGlobalPct: 25,
  },
  E: {
    uVentanaMax: 2.4,
    vidriadoNortePct: 45,
    vidriadoSurPct: 22,
    vidriadoOPPct: 25,
    vidriadoGlobalPct: 20,
  },
  F: {
    uVentanaMax: 2.4,
    vidriadoNortePct: 40,
    vidriadoSurPct: 20,
    vidriadoOPPct: 22,
    vidriadoGlobalPct: 20,
  },
  G: {
    uVentanaMax: 2.4,
    vidriadoNortePct: 35,
    vidriadoSurPct: 15,
    vidriadoOPPct: 20,
    vidriadoGlobalPct: 15,
  },
  H: {
    uVentanaMax: 2.0,
    vidriadoNortePct: 30,
    vidriadoSurPct: 12,
    vidriadoOPPct: 15,
    vidriadoGlobalPct: 12,
  },
  I: {
    uVentanaMax: 1.8,
    vidriadoNortePct: 25,
    vidriadoSurPct: 10,
    vidriadoOPPct: 12,
    vidriadoGlobalPct: 10,
  },
};

/**
 * Exigencias por zona. Los U máximos opacos (techo, muro, piso ventilado)
 * vienen de la fuente ÚNICA `ZONAS_CLIMATICAS_OGUC` del motor térmico, para
 * que pantalla, memoria y motor no puedan contradecirse. Antes había una
 * segunda tabla copiada aquí que podía divergir.
 */
const EXIGENCIAS_RES1636 = Object.fromEntries(
  (Object.keys(VIDRIADO_REFERENCIA) as ZonaTermicaLetra[]).map((zona) => [
    zona,
    {
      techo: ZONAS_CLIMATICAS_OGUC[zona].techo,
      muro: ZONAS_CLIMATICAS_OGUC[zona].muro,
      pisoVentilado: ZONAS_CLIMATICAS_OGUC[zona].pisoVentilado,
      ...VIDRIADO_REFERENCIA[zona],
    },
  ]),
) as Record<ZonaTermicaLetra, ExigenciaZona>;

/** Solo para pruebas: exigencias resueltas por zona. */
export function exigenciasPorZona(zona: ZonaTermicaLetra): ExigenciaZona {
  return EXIGENCIAS_RES1636[zona];
}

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

const ZONAS_VALIDAS: ReadonlySet<string> = new Set([
  "A", "B", "C", "D", "E", "F", "G", "H", "I",
]);

/**
 * Retorna la zona térmica (A–I) y el flag PDA para una comuna dada.
 * Si la comuna no está en el catálogo, `zona` es `null`: no se inventa una
 * zona (antes se devolvía «D» en silencio y una comuna del sur quedaba
 * calculada como Santiago). Quien llama debe pedir la zona manual.
 */
export function getZonaFromComuna(comuna: string): {
  zona: ZonaTermicaLetra | null;
  isPDA: boolean;
} {
  const entry = zonasTermicas.find(
    (z) => z.comuna.toLowerCase() === comuna.toLowerCase(),
  );
  const isPDA = COMUNAS_PDA.has(comuna);
  const zona =
    entry && ZONAS_VALIDAS.has(entry.zonaPDA)
      ? (entry.zonaPDA as ZonaTermicaLetra)
      : null;
  return { zona, isPDA };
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
      `REFERENCIA_EXCEDIDA${pdaTag}: ${el.nombre} — U calculada ${uCalculadoWm2K.toFixed(3)} W/m²K > límite de referencia ${uExigidoWm2K.toFixed(3)} W/m²K (Zona ${zona}). Eficiencia comparativa: ${eficienciaPct.toFixed(0)}%.`,
    );
  }

  return {
    elemento: el,
    rtM2KW,
    uCalculadoWm2K,
    uExigidoWm2K,
    eficienciaPct: Number(eficienciaPct.toFixed(1)),
    cumple,
    estadoNormativo: "verificar",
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
        `REFERENCIA_VIDRIADO_EXCEDIDA: Fachada ${orientacion} — ${porcentajeReal.toFixed(1)}% > referencia ${porcentajeMaximoPct}% (Zona ${zona}); confirmar con la matriz vigente del DS N°15/2024.`,
      );
    }
    if (!cumpleU && pesoTotal > 0) {
      tw.push(
        `REFERENCIA_U_VENTANA_EXCEDIDA: Fachada ${orientacion} — U_prom ${uVentanaPromedio.toFixed(2)} W/m²K > referencia ${uVentanaMaximaZona} W/m²K (Zona ${zona}); confirmar con la matriz vigente del DS N°15/2024.`,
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
      estadoNormativo: "verificar",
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

  if (!allElementsValid) {
    const failing = elementosResultados
      .filter((r) => !r.cumple)
      .map((r) => r.elemento.nombre);
    warnings.push(
      `REFERENCIA_EXCEDIDA: ${failing.length} elemento(s) superan los límites locales de referencia — ${failing.join(", ")}.`,
    );
  }
  if (!allVidriazosValid) {
    warnings.push(
      "REFERENCIA_VIDRIADO_EXCEDIDA: superficie vidriada supera límites locales de referencia en al menos una fachada.",
    );
  }
  if (isPDA) {
    warnings.push(
      `ZONA PDA: ${comuna || "Esta comuna"} aplica PDA — exigencias de muro y techo son una zona más estrictas.`,
    );
  }
  warnings.push(
    "VERIFICAR_OGUC_4_1_10: comparación indicativa con límites locales; validar zona por comuna, elemento y matriz de ventanas contra el DS N°15/2024 antes de usarla como cumplimiento.",
  );

  return {
    zonaTermica: zona,
    comuna,
    isPDA,
    elementosResultados,
    vidriazoPorFachada,
    isValid: false,
    estadoNormativo: "verificar",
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
