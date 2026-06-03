/**
 * Motor de Cálculo Eléctrico Unificado — v1.0
 *
 * Fuente única de verdad para todos los cálculos del módulo eléctrico.
 *
 * Normativa:
 *   - RIC N°4 SEC Chile (protecciones, conductores, caída de tensión)
 *   - IEC 60364        (instalaciones eléctricas de baja tensión)
 *   - IEC 60228        (conductores — resistencias)
 *   - IEC 60898        (disyuntores — serie normalizada)
 *
 * Reemplaza:
 *   - calcCircuito() embebido en page.tsx         (Sistema A)
 *   - ElectricalEngine.automagicCircuit()          (Sistema B — migración futura)
 *   - calculos_ingenieria.ts                       (Legacy — deprecated)
 */

import {
  CONDUCTORES,
  TEMP_FACTORS,
  AGRUP_FACTORS,
  CONDUIT_DN,
  DISYUNTORES,
  DIFERENCIALES,
  SECCION_MINIMA,
  limiteOcupacion,
  seccionPE,
  getAmpacidad,
  type ConductorEntry,
  type MetodoInstalacion,
} from "../data/conductorCatalog";

// ── Re-exportar catálogo para consumo desde page.tsx ──────────────────────

export {
  CONDUCTORES,
  TEMP_FACTORS,
  AGRUP_FACTORS,
  CONDUIT_DN,
  DISYUNTORES,
  DIFERENCIALES,
  SECCION_MINIMA,
  limiteOcupacion,
  seccionPE,
  getAmpacidad,
  type ConductorEntry,
  type MetodoInstalacion,
};

// ══════════════════════════════════════════════════════════════════════════════
//  CONSTANTES FUNDAMENTALES
// ══════════════════════════════════════════════════════════════════════════════

/** Resistividad del cobre a 20°C (Ω·mm²/m) — γ = 56 m/(Ω·mm²) */
export const RHO_CU_20C = 0.01786;

/** Resistividad del cobre a 70°C (Ω·mm²/m) — temperatura de servicio */
export const RHO_CU_70C = 0.02134;

/** Voltaje nominal monofásico Chile (V) */
export const VOLTAJE_MONO = 220;

/** Voltaje nominal trifásico Chile (V) */
export const VOLTAJE_TRI = 380;

// ══════════════════════════════════════════════════════════════════════════════
//  TIPOS
// ══════════════════════════════════════════════════════════════════════════════

export interface CalcConfig {
  /** Factor de corrección por temperatura (kt) */
  kt: number;
  /** Factor de corrección por agrupamiento (ka) */
  ka: number;
  /** Longitud del alimentador (m) — para ΔV total */
  longAlim: number;
  /** Factor de demanda global efectivo (de calcDemandaRIC) */
  fdGlobal: number;
  /** Método de instalación — default B2 */
  metodo?: MetodoInstalacion;
}

export interface CircuitoInput {
  tipo: string;
  conexion: "mono" | "tri";
  potencia: number;
  cantidad: number;
  longitud: number;
  fp: number;
}

export interface CalcResult {
  V: number;
  potenciaTotal: number;
  potenciaDemanda: number;
  corriente: number;
  corrienteDemanda: number;
  seccion: string;
  seccionNum: number;
  r: number;
  dExt: number;
  ampacidadNom: number;
  ampacidadCorr: number;
  kt: number;
  ka: number;
  disyuntor: number;
  diferencial: number;
  sensibilidad: number;
  caidaV: number;
  caidaPct: number;
  caidaTotal: number;
  nConductores: number;
  fd: number;
  seccionPE: number;
  cumpleTerminal: boolean;
  cumpleTotal: boolean;
  cumpleAmpacidad: boolean;
  cumpleReglaOro: boolean;
}

// ══════════════════════════════════════════════════════════════════════════════
//  DEMANDA POR TRAMOS — RIC N°4 TABLA A
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Calcula potencia demandada según RIC N°4 Tabla A (viviendas).
 *
 * Tramos:
 *   0 – 1.000 W    → 100%
 *   1.001 – 5.000 W → 40%
 *   > 5.000 W       → 25%
 *
 * @returns demandadaW (W) y fdEfectivo (ratio demandada/instalada)
 */
export function calcDemandaRIC(potenciaInstaladaW: number): {
  demandadaW: number;
  fdEfectivo: number;
} {
  if (potenciaInstaladaW <= 0) return { demandadaW: 0, fdEfectivo: 1 };

  const P = potenciaInstaladaW;
  let demandada: number;

  if (P <= 1000) {
    demandada = P;
  } else if (P <= 5000) {
    demandada = 1000 + (P - 1000) * 0.40;
  } else {
    demandada = 1000 + 4000 * 0.40 + (P - 5000) * 0.25;
  }

  return {
    demandadaW: Math.round(demandada),
    fdEfectivo: demandada / P,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//  CLASIFICACIÓN DE EMPALME — SEC CHILE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Verifica la clase de empalme según potencia demandada.
 * Retorna advertencia si excede Clase D (soft warning, no hard limit).
 */
export function verificarClaseEmpalme(
  potenciaDemandadaW: number,
  tipo: "mono" | "tri",
): { clase: string; advertencia: string | null } {
  const kW = potenciaDemandadaW / 1000;

  if (kW <= 10) return { clase: "D", advertencia: null };

  if (tipo === "mono") {
    return {
      clase: "C+",
      advertencia: `Potencia demandada ${kW.toFixed(1)} kW excede límite Clase D monofásico (10 kW). Requiere empalme Clase C o superior.`,
    };
  }

  if (kW <= 50)
    return {
      clase: "C",
      advertencia: `Potencia demandada ${kW.toFixed(1)} kW → Clase C (hasta 50 kW).`,
    };
  if (kW <= 500)
    return {
      clase: "B",
      advertencia: `Potencia demandada ${kW.toFixed(1)} kW → Clase B (hasta 500 kW).`,
    };
  return {
    clase: "A",
    advertencia: `Potencia demandada ${kW.toFixed(1)} kW → Clase A (sobre 500 kW).`,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//  COMPONENTES DE TABLERO — RIC N°2
// ══════════════════════════════════════════════════════════════════════════════

export interface ComponentesTablero {
  disyuntorGeneralIn: number;
  polos: string;         // "2P" o "4P"
  lucesPiloto: number;   // 1 o 3
  proteccionPiloto: string; // "1 × Fusible gG 2A" o "3 × Fusible gG 2A"
}

/**
 * Calcula los componentes obligatorios del tablero según RIC N°2.
 * El disyuntor general debe ser omnipolar (corta neutro).
 */
export function calcComponentesTablero(
  totalIDem: number,
  conexion: "mono" | "tri",
): ComponentesTablero {
  // Dimensionamiento al 125% de la corriente de demanda
  const inCalculado = totalIDem * 1.25;
  const disyuntorGen = DISYUNTORES.find(d => d >= inCalculado) ?? 200;

  return {
    disyuntorGeneralIn: disyuntorGen,
    polos: conexion === "tri" ? "4P" : "2P",
    lucesPiloto: conexion === "tri" ? 3 : 1,
    proteccionPiloto: conexion === "tri" ? "3 × Fusibles gG 2A" : "1 × Fusible gG 2A",
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//  MOTOR DE CÁLCULO PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Calcula todos los parámetros eléctricos de un circuito individual.
 *
 * Algoritmo de selección conductor + disyuntor (Regla de Oro RIC N°4 Art. 4.2):
 *   1. Para cada sección (desde mínima hacia arriba):
 *      a. Iz_corr = ampacidad_base × kt × ka
 *      b. Buscar disyuntor In donde: Ib ≤ In ≤ Iz_corr
 *      c. Si existe In válido: verificar ΔV ≤ 3%
 *      d. Si ΔV OK: seleccionar este par (sección, In). FIN.
 *   2. Si no se encuentra par válido: usar mayor sección + menor disyuntor viable.
 *      Los flags cumpleReglaOro / cumpleTerminal indicarán la infracción.
 *
 * Caída de tensión:
 *   ΔV = factor × L × I × ρ₇₀ / S
 *   factor: 2 (monofásico) o √3 (trifásico)
 *   ρ₇₀ = 0.02134 Ω·mm²/m (cobre a temperatura de servicio 70°C)
 *
 * @param input  Datos del circuito (tipo, conexión, potencia, etc.)
 * @param config Factores globales (kt, ka, longAlim, fdGlobal, método)
 */
export function calcCircuito(
  input: CircuitoInput,
  config: CalcConfig,
): CalcResult {
  const { kt, ka, longAlim, fdGlobal } = config;
  const metodo = config.metodo ?? "B2";

  // ── Voltaje y factores de cálculo ─────────────────────────────────────
  const V = input.conexion === "tri" ? VOLTAJE_TRI : VOLTAJE_MONO;
  const isTri = input.conexion === "tri";
  const voltFactor = isTri ? Math.sqrt(3) : 1; // divisor para corriente
  const caidaFactor = isTri ? Math.sqrt(3) : 2; // multiplicador para ΔV
  const nConductores = isTri ? 4 : 2; // L+N (mono) o 3L+N (tri)
  const conductoresCargados: 2 | 3 = isTri ? 3 : 2;

  // ── Potencias ─────────────────────────────────────────────────────────
  const potenciaTotal = input.potencia * input.cantidad;
  const potenciaDemanda = potenciaTotal * fdGlobal;

  // ── Corrientes ────────────────────────────────────────────────────────
  // Ib = P / (V × FP × factor) — corriente de diseño (sin reducción por FD)
  // El conductor se dimensiona para la carga completa.
  const corriente =
    potenciaTotal / (V * input.fp * voltFactor);
  const corrienteDemanda =
    potenciaDemanda / (V * input.fp * voltFactor);

  // ── Sección mínima por tipo de circuito ───────────────────────────────
  const minSec = SECCION_MINIMA[input.tipo] ?? 1.5;

  // ── Selección de conductor + disyuntor ────────────────────────────────
  // Algoritmo: Regla de Oro Ib ≤ In ≤ Iz_corr + ΔV ≤ 3%

  // Pre-calcular fallback (menor conductor que soporte Ib)
  let selectedCond: ConductorEntry = CONDUCTORES[CONDUCTORES.length - 1];
  let selectedBreaker: number =
    DISYUNTORES.find((d) => d >= corriente) ??
    DISYUNTORES[DISYUNTORES.length - 1];

  for (const cond of CONDUCTORES) {
    if (cond.secNum < minSec) continue;

    const Iz =
      getAmpacidad(cond, metodo, conductoresCargados) * kt * ka;
    if (Iz < corriente) continue; // conductor no soporta Ib

    // Actualizar fallback al menor conductor viable
    if (selectedCond === CONDUCTORES[CONDUCTORES.length - 1]) {
      selectedCond = cond;
    }

    // Buscar disyuntor que cumpla Ib ≤ In ≤ Iz
    const breaker = DISYUNTORES.find(
      (In) => In >= corriente && In <= Iz,
    );
    if (breaker === undefined) continue; // no hay disyuntor en rango

    // Verificar caída de tensión terminal ≤ 3%
    const dvPct =
      ((caidaFactor * input.longitud * corriente * RHO_CU_70C) /
        cond.secNum /
        V) *
      100;

    if (dvPct <= 3.0) {
      selectedCond = cond;
      selectedBreaker = breaker;
      break; // ✓ Par óptimo encontrado
    }
    // ΔV > 3% → probar sección mayor (mayor S = menor ΔV)
  }

  // ── Resultados del conductor seleccionado ─────────────────────────────
  const ampBase = getAmpacidad(
    selectedCond,
    metodo,
    conductoresCargados,
  );
  const ampacidadNom = ampBase;
  const ampacidadCorr = ampBase * kt * ka;

  // ── Caída de tensión ──────────────────────────────────────────────────
  // ΔV_terminal = factor × L × I × ρ₇₀ / S
  const caidaV =
    (caidaFactor * input.longitud * corriente * RHO_CU_70C) /
    selectedCond.secNum;
  const caidaPct = (caidaV / V) * 100;

  // ΔV_alimentador (estimado con mismo conductor — se refina con alimentador real)
  const caidaAlimV =
    longAlim > 0
      ? (2 * longAlim * corriente * RHO_CU_70C) / selectedCond.secNum
      : 0;
  const caidaTotal = caidaPct + (caidaAlimV / V) * 100;

  // ── Conductor PE — RIC N°4 Tabla 5.1 ──────────────────────────────────
  const PE = seccionPE(selectedCond.secNum);

  // ── Validaciones normativas ───────────────────────────────────────────
  const cumpleTerminal = caidaPct <= 3;
  const cumpleTotal = caidaTotal <= 5;
  const cumpleAmpacidad = corriente <= ampacidadCorr;
  const cumpleReglaOro =
    corriente <= selectedBreaker && selectedBreaker <= ampacidadCorr;

  // ── Diferencial (RCD) — RIC N°4 ───────────────────────────────────────
  // In_dif >= In_disyuntor
  const diferencial = DIFERENCIALES.find((d) => d >= selectedBreaker) ?? 125;
  const sensibilidad = 30; // mA, estándar para circuitos terminales

  return {
    V,
    potenciaTotal,
    potenciaDemanda,
    corriente,
    corrienteDemanda,
    seccion: selectedCond.cal,
    seccionNum: selectedCond.secNum,
    r: selectedCond.r,
    dExt: selectedCond.dExt,
    ampacidadNom,
    ampacidadCorr,
    kt,
    ka,
    disyuntor: selectedBreaker,
    diferencial,
    sensibilidad,
    caidaV,
    caidaPct,
    caidaTotal,
    nConductores,
    fd: fdGlobal,
    seccionPE: PE,
    cumpleTerminal,
    cumpleTotal,
    cumpleAmpacidad,
    cumpleReglaOro,
  };
}
