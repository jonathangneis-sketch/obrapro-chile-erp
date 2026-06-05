/**
 * MOTOR NCh433:2026 — Diseño Sísmico Chile
 * Referencia: NCh433 Of.2009 (mod. DS61/2011) + actualización conceptual 2026
 * Clasificación: VS30, Zona sísmica, Sistema estructural, Cortante Basal
 */

export type ZonaSismica     = "Z1" | "Z2" | "Z3";
export type ClaseSuelo      = "S1" | "S2" | "S3" | "S4";
export type SistemaEstructural =
  | "albanileria"
  | "hormigon_porticos"
  | "hormigon_muros"
  | "acero"
  | "madera_ligero"
  | "madera_clt";

export interface InputNCh433 {
  vs30_ms:         number;           // Velocidad de onda de corte promedio (m/s)
  zona:            ZonaSismica;      // Zona sísmica chilena
  sistema:         SistemaEstructural;
  pisos:           number;           // Número de pisos sobre terreno
  peso_W_kN:       number;           // Peso total sísmico (kN)
  importancia_I?:  number;           // Factor de importancia (default 1.0)
  altura_total_m?: number;           // Altura total edificio (m), calculada si no se entrega
}

export interface ResultadoNCh433 {
  // Clasificación
  claseSuelo:        ClaseSuelo;
  vs30_ms:           number;
  // Factores
  factor_S:          number;
  aceleracion_ag:    number;   // fracción de g (ej: 0.3)
  factor_R:          number;
  factor_I:          number;
  // Resultados
  periodo_T_s:       number;
  Cs:                number;   // Coeficiente sísmico
  Cs_usado:          number;   // Cs ≥ 0.075
  cortante_base_V_kN: number;
  drift_limite:      number;   // fracción (ej: 0.0025)
  // Diagnóstico
  cumple_Cs_minimo:  boolean;
  descripcion_suelo: string;
  descripcion_sistema: string;
  advertencias:      string[];
}

// ── Tablas normativas ────────────────────────────────────────────────────────

const CLASIFICACION_SUELO: Array<{ min: number; clase: ClaseSuelo; S: number; descripcion: string }> = [
  { min: 750, clase: "S1", S: 1.0, descripcion: "Roca o suelo muy rígido (Vs30 ≥ 750 m/s)" },
  { min: 380, clase: "S2", S: 1.2, descripcion: "Roca blanda o suelo rígido (380 ≤ Vs30 < 750 m/s)" },
  { min: 180, clase: "S3", S: 1.4, descripcion: "Suelo medianamente rígido (180 ≤ Vs30 < 380 m/s)" },
  { min:   0, clase: "S4", S: 1.6, descripcion: "Suelo blando o muy blando (Vs30 < 180 m/s)" },
];

const ACELERACION_ZONA: Record<ZonaSismica, number> = {
  Z1: 0.30,  // Zona sísmica 1 — 0.30g
  Z2: 0.40,  // Zona sísmica 2 — 0.40g
  Z3: 0.50,  // Zona sísmica 3 — 0.50g
};

const FACTOR_R: Record<SistemaEstructural, { R: number; descripcion: string }> = {
  albanileria:      { R: 2.5, descripcion: "Albañilería confinada o reforzada" },
  hormigon_porticos:{ R: 5.0, descripcion: "Pórticos de hormigón armado" },
  hormigon_muros:   { R: 4.0, descripcion: "Muros de hormigón armado" },
  acero:            { R: 6.0, descripcion: "Estructura de acero — pórtico dúctil" },
  madera_ligero:    { R: 6.5, descripcion: "Estructura liviana de madera (plataforma)" },
  madera_clt:       { R: 6.0, descripcion: "Madera CLT — paneles masivos" },
};

const CS_MINIMO = 0.075;

// ── Motor principal ──────────────────────────────────────────────────────────

export class MotorNCh433_2026 {
  static calcular(input: InputNCh433): ResultadoNCh433 {
    const advertencias: string[] = [];
    const { vs30_ms, zona, sistema, pisos, peso_W_kN } = input;
    const I = input.importancia_I ?? 1.0;
    const H = input.altura_total_m ?? pisos * 3.0;

    // 1. Clasificar suelo por VS30
    const suelo = CLASIFICACION_SUELO.find(s => vs30_ms >= s.min)
      ?? CLASIFICACION_SUELO[CLASIFICACION_SUELO.length - 1];

    // 2. Aceleración zona sísmica
    const ag = ACELERACION_ZONA[zona];

    // 3. Factor de modificación de respuesta
    const { R, descripcion: desc_sistema } = FACTOR_R[sistema];

    // 4. Periodo fundamental
    const T = 0.1 * pisos;

    // 5. Coeficiente sísmico de diseño
    const Cs_calculado = (ag * suelo.S * I) / R;
    const Cs_usado = Math.max(Cs_calculado, CS_MINIMO);

    if (Cs_calculado < CS_MINIMO) {
      advertencias.push(
        `Cs calculado (${Cs_calculado.toFixed(4)}) < Cs_mín (${CS_MINIMO}). Se usa Cs_mín = ${CS_MINIMO}.`
      );
    }

    // 6. Cortante basal
    const V = Cs_usado * peso_W_kN;

    // 7. Drift límite
    const drift_limite = R >= 6 ? 0.0025 : 0.002;

    // Advertencias adicionales
    if (pisos > 20 && sistema === "albanileria") {
      advertencias.push("Albañilería sobre 20 pisos: verificar procedimientos especiales NCh433 Art.7.");
    }
    if (suelo.clase === "S4") {
      advertencias.push("Suelo S4: requiere estudio geotécnico detallado y posible mejoramiento de suelo.");
    }
    if (I === 1.0 && zona === "Z3") {
      advertencias.push("Zona 3 con I=1.0: evaluar si el uso requiere I≥1.3 (NCh433 Tabla 3).");
    }

    return {
      claseSuelo:           suelo.clase,
      vs30_ms,
      factor_S:             suelo.S,
      aceleracion_ag:       ag,
      factor_R:             R,
      factor_I:             I,
      periodo_T_s:          T,
      Cs:                   Cs_calculado,
      Cs_usado,
      cortante_base_V_kN:   V,
      drift_limite,
      cumple_Cs_minimo:     Cs_calculado >= CS_MINIMO,
      descripcion_suelo:    suelo.descripcion,
      descripcion_sistema:  desc_sistema,
      advertencias,
    };
  }
}
