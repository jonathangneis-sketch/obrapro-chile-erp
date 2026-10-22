/**
 * DS MINECON N°66/2007 — Reglamento de Instalaciones Interiores y Medidores de
 * Gas (texto consolidado BCN, versión 02-08-2008). Sólo se codifica lo que
 * figura en el texto del articulado. Las Tablas V a XXII del Anexo (potencia de
 * artefactos, simultaneidad, pérdida máxima, D⁵, volúmenes, ventilación,
 * razón de vaporización) vienen como imagen del Diario Oficial y NO están en el
 * texto: no se transcriben de memoria.
 */

export type ClasePresion = "BPS" | "MPS" | "APS";

/** Art. 10, 98.2: BPS < 5 kPa; MPS entre 5 y 600 kPa; APS > 600 kPa. */
export function clasePresion(presionKPa: number): ClasePresion {
  if (presionKPa < 5) return "BPS";
  if (presionKPa <= 600) return "MPS";
  return "APS";
}

/** 45.2.9 d — tuberías sobre la presión de abastecimiento directo: v < 40 m/s. */
export const V_MAX_SOBRE_PRESION_DIRECTA_MS = 40;
/** 55.1.7 a-b — presión máxima de salida de reguladores de 2ª etapa / una etapa tipo 15. */
export const P_SALIDA_REGULADOR_MAX_KPA = 5.0;
/** 55.1.7 g — reguladores de primera etapa: salida máxima 100 kPa. */
export const P_SALIDA_PRIMERA_ETAPA_MAX_KPA = 100;
/** 55.1.8 — artefactos GLP normalmente a 2,7 kPa; hasta 3,4 kPa exigen regulación de dos etapas. */
export const P_SERVICIO_ARTEFACTO_GLP_NORMAL_KPA = 2.7;
export const P_SERVICIO_ARTEFACTO_GLP_MAX_KPA = 3.4;
/** 45.2.9 e.2 — con artefactos > 10 m sobre el punto de abastecimiento se corrige por altura. */
export const ALTURA_CORRECCION_DESDE_M = 10;
/** 45.2.9 e.2 — GLP: se puede omitir la pérdida por altura compensándola con el regulador hasta 3,24 kPa. */
export const GLP_COMPENSACION_ALTURA_MAX_KPA = 3.24;
/** 45.2.3 — prohibido cobre/bronce con H₂S > 7 mg/m³S. */
export const H2S_MAX_COBRE_MG_M3S = 7;
/** 91.3.2 g — conversión GLP→GN sin ampliar la red: hasta 5 kPa con regulador, o 140 kPa (Cu L) / 200 kPa (Cu K, acero). */
export const CONVERSION_GN_MAX_KPA = { reguladorPorArranque: 5, cobreL: 140, cobreKoAcero: 200 } as const;
/** 102.2 — industrial: ≤ 600 kPa afuera; ≤ 200 kPa en fase gaseosa al interior de edificios, salvo estudio. */
export const INDUSTRIAL_MAX_EXTERIOR_KPA = 600;
export const INDUSTRIAL_MAX_INTERIOR_KPA = 200;

export type MaterialTuberia =
  | "COBRE_L"
  | "COBRE_K"
  | "ACERO_SCH40"
  | "POLIETILENO";

export interface ChequeoDS66 {
  ok: boolean;
  errores: string[];
  avisos: string[];
}

/**
 * 45.2.2 / 45.3 — material admisible según la presión manométrica inicial.
 *  ≤ 140 kPa: al menos cobre tipo L; > 140 kPa: cobre tipo K sin costura;
 *  usos generales en baja y media presión: acero Sch 40 o superior;
 *  polietileno sólo fuera de edificios y enterrado.
 */
export function verificarMaterialPorPresion(p: {
  material: MaterialTuberia;
  presionInicialKPa: number;
  h2sMgM3S?: number;
  interiorEdificio?: boolean;
  enterrada?: boolean;
}): ChequeoDS66 {
  const errores: string[] = [];
  const avisos: string[] = [];
  const { material: m, presionInicialKPa: pr } = p;
  const esCobre = m === "COBRE_L" || m === "COBRE_K";
  if (esCobre && p.h2sMgM3S !== undefined && p.h2sMgM3S > H2S_MAX_COBRE_MG_M3S) {
    errores.push(`45.2.3: gas con ${p.h2sMgM3S} mg H₂S/m³S (> 7): prohibido cobre o bronce.`);
  }
  if (m === "COBRE_L" && pr > 140) {
    errores.push("45.2.2 b: sobre 140 kPa se exige cobre tipo K sin costura (o acero).");
  }
  if (m === "POLIETILENO") {
    if (p.interiorEdificio) errores.push("45.3 a: polietileno sólo fuera de los edificios.");
    if (p.enterrada === false) errores.push("45.3 a: el polietileno debe ir enterrado.");
  }
  if (pr > 600 && m !== "ACERO_SCH40") {
    avisos.push("Presión > 600 kPa (APS): el DS 66 la admite sólo en instalaciones industriales o con estudio justificado; usar acero.");
  }
  return { ok: errores.length === 0, errores, avisos };
}

/** 55.1.7 — presión de salida de regulador admisible según la etapa. */
export function verificarReguladorSalida(etapa: "PRIMERA" | "SEGUNDA_O_UNICA", presionSalidaKPa: number): ChequeoDS66 {
  const lim = etapa === "PRIMERA" ? P_SALIDA_PRIMERA_ETAPA_MAX_KPA : P_SALIDA_REGULADOR_MAX_KPA;
  const ok = presionSalidaKPa <= lim;
  return { ok, errores: ok ? [] : [`55.1.7: salida ${presionSalidaKPa} kPa > ${lim} kPa máx. del regulador de ${etapa === "PRIMERA" ? "primera etapa" : "segunda etapa/una etapa"}.`], avisos: [] };
}

/** 45.2.9 d — velocidad en tuberías sobre la presión de abastecimiento directo. */
export function verificarVelocidadAltaPresion(presionKPa: number, presionAbastecimientoDirectoKPa: number, velocidadMs: number): ChequeoDS66 {
  if (presionKPa <= presionAbastecimientoDirectoKPa) return { ok: true, errores: [], avisos: [] };
  const ok = velocidadMs < V_MAX_SOBRE_PRESION_DIRECTA_MS;
  return { ok, errores: ok ? [] : [`45.2.9 d: ${velocidadMs.toFixed(1)} m/s ≥ 40 m/s en tubería sobre la presión de abastecimiento directo.`], avisos: [] };
}

/** Volumen interior de un tramo cilíndrico, m³. */
export function volumenTuberiaM3(diametroInteriorMm: number, longitudM: number): number {
  const d = diametroInteriorMm / 1000;
  return (Math.PI * d * d * longitudM) / 4;
}

export interface PlanPruebaHermeticidad {
  presionPruebaKPa: number;
  /** espera de estabilización antes de la lectura inicial, min */
  estabilizacionMin: number;
  /** duración de la prueba, min = clamp(V·214, 15, 60) */
  duracionMin: number;
  /** pasos de presurización (incrementos de hasta 10 % de la presión de prueba) */
  pasosMinimos: number;
  volumenM3: number;
  medio: string;
}

/**
 * 78.3.5 — Prueba de hermeticidad de la red interior.
 *  c) presión mínima = 3 × presión de servicio, subiendo en incrementos de hasta 10 %;
 *  d) esperar ≥ 15 min de estabilización;
 *  e) duración = volumen (m³) × 214 min, mínimo 15 min y máximo 1 h (f.11).
 */
export function planPruebaHermeticidad(p: { volumenM3: number; presionServicioKPa: number }): PlanPruebaHermeticidad {
  const bruto = p.volumenM3 * 214;
  return {
    presionPruebaKPa: 3 * p.presionServicioKPa,
    estabilizacionMin: 15,
    duracionMin: Math.min(60, Math.max(15, bruto)),
    pasosMinimos: 10,
    volumenM3: p.volumenM3,
    medio: "aire o gas inerte (p. ej. N₂); inspección de uniones con agua jabonosa",
  };
}

/** 78.3.5 h — la prueba es satisfactoria si no hay movimiento perceptible del manómetro. */
export function resultadoHermeticidad(variacionKPa: number, resolucionManometroKPa: number): { ok: boolean; motivo: string } {
  const ok = Math.abs(variacionKPa) < resolucionManometroKPa;
  return { ok, motivo: ok ? "" : `Variación ${variacionKPa} kPa ≥ resolución del manómetro (${resolucionManometroKPa} kPa): hay fuga o falta estabilizar.` };
}
