/**
 * MOTOR NCh433 — Diseño Sísmico Chile
 * Referencia: NCh433.Of1996 Mod. 2009 (DS61/2011, texto refundido)
 *
 * ADVERTENCIA DE NOMENCLATURA (2026-08-13): el sufijo "2026" en el nombre
 * de este archivo/clase NO significa que implemente la revisión NCh433:2026
 * publicada por el INN. Esa revisión (madera liviana/CLT, acero conformado
 * en frío) aún no ha sido oficializada por decreto supremo MINVU ni tiene
 * fecha de entrada en vigencia confirmada. Este motor implementa la norma
 * VIGENTE HOY: NCh433.Of1996 Mod.2009 (DS61/2011). Verificar el estado de
 * oficialización de NCh433:2026 antes de renombrar o de asumir que el
 * cálculo ya incorpora esos parámetros.
 *
 * Fórmula del coeficiente sísmico C — Ec. (6-2), Art. 6.2.3.1:
 *   C = (2,75 · Ao · S) / (g · R) · (T'/T*)^n
 *   Cmín = Ao·S / (6·g)                         — Art. 6.2.3.1.1
 *   Cmáx = coef(R) · S · Ao/g  (Tabla 6.4)       — Art. 6.2.3.1.2
 *
 * Clasificación de suelo — Tabla 4.2 (vigente desde DS61/2011, 6 categorías
 * A-F por Vs30). Reemplaza la clasificación S1-S4 (4 categorías) del
 * Of.96 original, que quedó derogada para el cálculo de S/T0/T'/n/p.
 *
 * ADVERTENCIA: el período fundamental T* usado aquí es una estimación
 * empírica simplificada (T*≈0,1·N para estructuras bajas), NO un análisis
 * modal. La norma exige "un procedimiento fundamentado" (Art. 6.2.4) —
 * este motor es una herramienta de prediseño, no reemplaza el cálculo
 * estructural definitivo con modelo 3D.
 */

export type ZonaSismica = "Z1" | "Z2" | "Z3";
export type ClaseSuelo = "A" | "B" | "C" | "D" | "E" | "F";
export type SistemaEstructural =
  | "albanileria"
  | "hormigon_porticos"
  | "hormigon_muros"
  | "acero"
  | "madera_ligero"
  | "madera_clt";

export interface InputNCh433 {
  vs30_ms: number; // Velocidad de onda de corte promedio (m/s)
  zona: ZonaSismica; // Zona sísmica chilena
  sistema: SistemaEstructural;
  pisos: number; // Número de pisos sobre terreno
  peso_W_kN: number; // Peso total sísmico (kN)
  importancia_I?: number; // Factor de importancia (default 1.0 — Categoría II, Tabla 6.1)
  altura_total_m?: number; // Altura total edificio (m), calculada si no se entrega
  periodo_T_s?: number; // Período fundamental T* si se conoce (modal/analítico). Si no se entrega, se estima.
}

export interface ResultadoNCh433 {
  // Clasificación
  claseSuelo: ClaseSuelo;
  vs30_ms: number;
  // Factores (Tabla 6.3)
  factor_S: number;
  T0_s: number;
  Tprima_s: number;
  factor_n: number;
  factor_p: number;
  aceleracion_ag: number; // Ao, fracción de g (ej: 0.3)
  factor_R: number;
  factor_I: number;
  // Resultados
  periodo_T_s: number;
  Cs_formula: number; // C calculado por Ec. (6-2), sin acotar
  Cs_min: number; // Ao·S/6g — Art. 6.2.3.1.1
  Cs_max: number; // Tabla 6.4 — Art. 6.2.3.1.2
  Cs_usado: number; // C acotado entre Cs_min y Cs_max
  cortante_base_V_kN: number;
  drift_limite: number; // fracción (ej: 0.002 / 0.0025)
  // Diagnóstico
  gobernadoPor: "formula" | "minimo" | "maximo";
  descripcion_suelo: string;
  descripcion_sistema: string;
  advertencias: string[];
}

// ── Tablas normativas (NCh433 Mod. 2009, DS61/2011) ──────────────────────────

/**
 * Tabla 4.2 — Clasificación sísmica del terreno de fundación.
 * Tabla 6.3 — Valor de los parámetros que dependen del tipo de suelo.
 * Suelo F (especiales, ej. licuables, turbas, rellenos) NO tiene parámetros
 * tabulados: exige estudio de sitio específico (Art. 4.2.3.6) — no se calcula aquí.
 */
const CLASIFICACION_SUELO: Array<{
  min: number;
  clase: ClaseSuelo;
  S: number;
  T0: number;
  Tprima: number;
  n: number;
  p: number;
  descripcion: string;
}> = [
  {
    min: 900,
    clase: "A",
    S: 0.9,
    T0: 0.15,
    Tprima: 0.2,
    n: 1.0,
    p: 2.0,
    descripcion: "Roca, suelo cementado (Vs30 ≥ 900 m/s)",
  },
  {
    min: 500,
    clase: "B",
    S: 1.0,
    T0: 0.3,
    Tprima: 0.35,
    n: 1.33,
    p: 1.5,
    descripcion:
      "Roca blanda o fracturada, suelo muy denso o muy firme (500 ≤ Vs30 < 900 m/s)",
  },
  {
    min: 350,
    clase: "C",
    S: 1.05,
    T0: 0.4,
    Tprima: 0.45,
    n: 1.4,
    p: 1.6,
    descripcion: "Suelo denso o firme (350 ≤ Vs30 < 500 m/s)",
  },
  {
    min: 180,
    clase: "D",
    S: 1.2,
    T0: 0.75,
    Tprima: 0.85,
    n: 1.8,
    p: 1.0,
    descripcion: "Suelo medianamente denso, o firme (180 ≤ Vs30 < 350 m/s)",
  },
  {
    min: 0,
    clase: "E",
    S: 1.3,
    T0: 1.2,
    Tprima: 1.35,
    n: 1.8,
    p: 1.0,
    descripcion: "Suelo de compacidad o consistencia mediana (Vs30 < 180 m/s)",
  },
];

// Tabla 6.2 — Valor de la aceleración efectiva Ao
const ACELERACION_ZONA: Record<ZonaSismica, number> = {
  Z1: 0.2, // Zona sísmica 1 — 0.20g
  Z2: 0.3, // Zona sísmica 2 — 0.30g
  Z3: 0.4, // Zona sísmica 3 — 0.40g
};

// Tabla 6.4 — Valores máximos del coeficiente sísmico C: Cmáx = coef(R) · S · Ao/g
// Interpolado linealmente para R fuera de los nodos tabulados (2,3,4,5.5,6,7).
const CMAX_COEF_POR_R: Array<{ R: number; coef: number }> = [
  { R: 2, coef: 0.9 },
  { R: 3, coef: 0.6 },
  { R: 4, coef: 0.55 },
  { R: 5.5, coef: 0.4 },
  { R: 6, coef: 0.35 },
  { R: 7, coef: 0.35 },
];

function coefCmaxParaR(R: number): number {
  if (R <= CMAX_COEF_POR_R[0].R) return CMAX_COEF_POR_R[0].coef;
  const last = CMAX_COEF_POR_R[CMAX_COEF_POR_R.length - 1];
  if (R >= last.R) return last.coef;
  for (let i = 0; i < CMAX_COEF_POR_R.length - 1; i++) {
    const a = CMAX_COEF_POR_R[i];
    const b = CMAX_COEF_POR_R[i + 1];
    if (R >= a.R && R <= b.R) {
      const t = (R - a.R) / (b.R - a.R);
      return a.coef + t * (b.coef - a.coef);
    }
  }
  return last.coef;
}

// R — Factor de modificación de respuesta (Tabla 5.1/5.2, según sistema/material).
// NOTA: estos valores por sistema son una simplificación de la matriz completa de
// NCh433 (que distingue por material Y subtipo de sistema resistente); para un
// proyecto real el R debe verificarse contra la Tabla 5.1/5.2 específica.
const FACTOR_R: Record<SistemaEstructural, { R: number; descripcion: string }> =
  {
    albanileria: { R: 2.5, descripcion: "Albañilería confinada o reforzada" },
    hormigon_porticos: { R: 5.0, descripcion: "Pórticos de hormigón armado" },
    hormigon_muros: { R: 4.0, descripcion: "Muros de hormigón armado" },
    acero: { R: 6.0, descripcion: "Estructura de acero — pórtico dúctil" },
    madera_ligero: {
      R: 6.5,
      descripcion: "Estructura liviana de madera (plataforma)",
    },
    madera_clt: { R: 6.0, descripcion: "Madera CLT — paneles masivos" },
  };

const GRAVEDAD_G = 9.81;

// ── Motor principal ──────────────────────────────────────────────────────────

export class MotorNCh433_2026 {
  static calcular(input: InputNCh433): ResultadoNCh433 {
    const advertencias: string[] = [];
    const { vs30_ms, zona, sistema, pisos, peso_W_kN } = input;
    if (zona !== "Z1" && zona !== "Z2" && zona !== "Z3") {
      throw new RangeError(
        "Selecciona la zona sísmica según el emplazamiento y la fuente oficial.",
      );
    }
    const I = input.importancia_I ?? 1.0;
    input.altura_total_m ?? pisos * 3.0;

    // 1. Clasificar suelo por VS30 — Tabla 4.2
    const suelo =
      CLASIFICACION_SUELO.find((s) => vs30_ms >= s.min) ??
      CLASIFICACION_SUELO[CLASIFICACION_SUELO.length - 1];

    // 2. Aceleración efectiva de zona — Tabla 6.2
    const ag = ACELERACION_ZONA[zona];

    // 3. Factor de modificación de respuesta
    const { R, descripcion: desc_sistema } = FACTOR_R[sistema];

    // 4. Período fundamental T* — si no se entrega, estimación empírica simplificada.
    //    NCh433 Art. 6.2.4 exige "un procedimiento fundamentado" (modal/analítico);
    //    T=0,1·N es solo un prediseño para estructuras bajas y regulares.
    const T = input.periodo_T_s ?? 0.1 * pisos;
    if (!input.periodo_T_s) {
      advertencias.push(
        "Período T* estimado como 0,1×N (prediseño). Para el cálculo estructural definitivo debe obtenerse de un análisis modal (NCh433 Art. 6.2.4).",
      );
    }

    // 5. Coeficiente sísmico — Ec. (6-2): C = 2,75·Ao·S/(g·R) · (T'/T*)^n
    const factorPeriodo = Math.pow(suelo.Tprima / Math.max(T, 0.01), suelo.n);
    const Cs_formula = ((2.75 * ag * suelo.S) / R) * factorPeriodo;

    // 6. Cotas — Art. 6.2.3.1.1 (mínimo) y 6.2.3.1.2 (máximo, Tabla 6.4)
    const Cs_min = (ag * suelo.S) / 6;
    const Cs_max = coefCmaxParaR(R) * suelo.S * ag;

    let Cs_usado = Cs_formula;
    let gobernadoPor: "formula" | "minimo" | "maximo" = "formula";
    if (Cs_formula > Cs_max) {
      Cs_usado = Cs_max;
      gobernadoPor = "maximo";
    } else if (Cs_formula < Cs_min) {
      Cs_usado = Cs_min;
      gobernadoPor = "minimo";
      advertencias.push(
        `C calculado (${Cs_formula.toFixed(4)}) < Cmín (${Cs_min.toFixed(4)}) — se usa Cmín = Ao·S/6g (Art. 6.2.3.1.1).`,
      );
    }

    // 7. Cortante basal — Q0 = C·I·P
    const V = Cs_usado * I * peso_W_kN;

    // 8. Drift límite (Art. 5.9 — desplazamiento relativo máximo)
    const drift_limite = sistema === "albanileria" ? 0.002 : 0.002;
    // NCh433 fija 0,002 como límite general (0,001 en algunos casos de albañilería
    // no reforzada). No existe un límite "0,0025 si R≥6" en el texto vigente —
    // corregido respecto de una versión previa de este motor que lo asumía.

    // Advertencias adicionales
    if (pisos > 20 && sistema === "albanileria") {
      advertencias.push(
        "Albañilería sobre 20 pisos: verificar procedimientos especiales NCh433 Art.7.",
      );
    }
    if (suelo.clase === "E") {
      advertencias.push(
        "Suelo Tipo E: verificar amplificación y asentamientos; puede requerir mejoramiento de suelo.",
      );
    }
    if (vs30_ms < 180) {
      advertencias.push(
        "Vs30 < 180 m/s: evaluar si corresponde Suelo Tipo F (licuables, turbas, rellenos no controlados, arcillas de alta plasticidad) — requiere estudio de sitio específico (Art. 4.2.3.6), fuera del alcance de esta tabla simplificada.",
      );
    }
    if (I === 1.0 && zona === "Z3") {
      advertencias.push(
        "Zona 3 con I=1.0: verificar categoría de ocupación del edificio — Categorías III/IV exigen I=1.2 (NCh433 Tabla 6.1).",
      );
    }

    return {
      claseSuelo: suelo.clase,
      vs30_ms,
      factor_S: suelo.S,
      T0_s: suelo.T0,
      Tprima_s: suelo.Tprima,
      factor_n: suelo.n,
      factor_p: suelo.p,
      aceleracion_ag: ag,
      factor_R: R,
      factor_I: I,
      periodo_T_s: T,
      Cs_formula,
      Cs_min,
      Cs_max,
      Cs_usado,
      cortante_base_V_kN: V,
      drift_limite,
      gobernadoPor,
      descripcion_suelo: suelo.descripcion,
      descripcion_sistema: desc_sistema,
      advertencias,
    };
  }
}
