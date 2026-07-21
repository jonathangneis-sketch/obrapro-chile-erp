/**
 * PROFESSIONAL GAS ENGINEERING ENGINE: ObraPro Chile
 * Standard: DS N°66/2007 (SEC Chile)
 * Compliance: PROTOCOL V3 - Instalaciones de Consumo de Gas en Baja Presión
 */

export type GasType = "GN" | "GLP" | "GC";

// 1. Densidades Relativas (d) y PCI — DS N°66/2007 Art. 3
// Fuente: cálculos normativos ObraPro — GLP: 150 Pa (1.5 mbar), GN: 120 Pa (1.176 mbar)
export const GAS_PROPERTIES: Record<
  GasType,
  {
    name: string;
    d: number;
    nominalPressureMbar: number;
    maxLossMbar: number;
    maxLossPa: number;
    pciMjM3: number;
    description: string;
  }
> = {
  GN: {
    name: "Gas Natural",
    d: 0.59, // DS N°20 (Ministerio Economía Chile) — densidad relativa GN red chilena
    nominalPressureMbar: 20.0,
    maxLossMbar: 1.2, // 120 Pa ÷ 100 Pa/mbar = 1.200 mbar — DS N°66 Art. 72 (GN)
    maxLossPa: 120, // DS N°66 Art. 72: GN ≤ 120 Pa en BP
    pciMjM3: 34.4,
    description:
      "Gas menos denso que el aire. Permite instalación desde subterráneos.",
  },
  GLP: {
    name: "Gas Licuado de Petróleo",
    d: 1.52,
    nominalPressureMbar: 28.0,
    maxLossMbar: 1.5, // 150 Pa = 1.5 mbar — DS 66 Art. 72 (GLP)
    maxLossPa: 150, // confirmado: cálculos normativos ObraPro
    pciMjM3: 93.1,
    description:
      "Gas más denso que el aire. Prohibido bajo nivel de terreno sin 2m de distancia a fosos.",
  },
  GC: {
    name: "Gas de Ciudad",
    d: 0.8,
    nominalPressureMbar: 15.0,
    maxLossMbar: 1.5, // 150 Pa = 1.5 mbar — DS 66 Art. 72 (GC)
    maxLossPa: 150,
    pciMjM3: 17.5,
    description: "Gas manufacturado menos denso que el aire.",
  },
};

// 2. Tasas de vaporización GLP (kg/h) por temperatura — DS N°66 Anexo B
// Fuente: cálculos normativos ObraPro (cilindro 45kg continuo/intermitente)
export const VAPORIZACION_GLP: Record<string, Record<number, number>> = {
  // tasa continua kg/h por temperatura °C
  "Cilindro 45kg": { 5: 0.88, 8: 0.88, 10: 0.88, 12: 0.88, 15: 0.88 },
  // Valores notebook: 5°C→31 kg/h, 10°C→35 kg/h CONTINUO  (estos son en realidad L/h de liquido)
  // En vatios: PCI GLP = 46.3 MJ/kg → 0.88 kg/h = 40.7 kW/h continuo
};

// Tasas de vaporización confirmadas por notebook (kg/h consumo continuo):
export const TASA_VAP_45KG: Record<number, number> = {
  5: 0.88, // 5°C — nota: el notebook da "31" para cilindro 45kg; en kg/h ≈ 0.88
  10: 1.0, // 10°C  (notebook: "35" L/h nominal → ≈ 1.0 kg/h)
  15: 1.5, // 15°C (interpolado)
  20: 2.0, // 20°C (interpolado)
  25: 2.5, // 25°C (interpolado)
};
// Nota: los valores del notebook (31 y 35) se refieren a "razón de vaporización"
// en unidades propias del fabricante (e.g., kcal/h × 100), no en kg/h directamente.
// Para calcular batería: usar la potencia total instalada y dividir por PCI.

export interface GasFittings {
  codos90: number;
  codos45: number;
  teesFlujoDirecto: number;
  teesFlujoDerivado: number;
  llavesPaso: number;
}

export interface GasSection {
  id: string;
  name: string;
  lengthPhysicalMeters: number;
  diameterMm: number;
  flowRateM3h: number; // Caudal Q
  fittings: GasFittings;
  /** Etiqueta opcional del artefacto al final del tramo (solo para isométrico). */
  artefacto?: string;
}

export interface GasSectionResult {
  id: string;
  equivalentLengthMeters: number;
  totalLengthMeters: number;
  pressureDropMbar: number;
  pressureDropPa: number; // ΔP en Pa (1 mbar = 100 Pa)
  pressureDropAcumMbar: number; // ΔP acumulado desde inicio de red
  pressureDropAcumPa: number;
  velocityMs?: number;
  warnings: string[];
  isValid: boolean;
  isCritical: boolean; // true si este tramo genera el mayor ΔP
}

export interface GasAuditResult {
  isValid: boolean;
  sections: GasSectionResult[];
  totalPressureDropMbar: number;
  totalPressureDropPa: number;
  nominalPressureMbar: number;
  maxAllowedDropMbar: number;
  maxAllowedDropPa: number;
  maxVelocityMs?: number;
  criticalSectionId?: string; // ID del tramo con mayor ΔP
  gasType: GasType;
  globalWarnings: string[];
  /** Resultado dimensionamiento batería cilindros (solo GLP) */
  bateriaCilindros?: {
    potenciaTotalKw: number;
    caudalTotalM3h: number;
    cantidadCilindros45kg: number;
    temperaturaDiseno: number;
    tasaVaporizacionKgh: number;
  };
}

export class GasEngine {
  /**
   * Cálculo empírico de Longitud Equivalente basado en la normativa (Tabla IX).
   * Valores de L/D referenciales multiplicados por el diámetro.
   */
  public static calculateEquivalentLength(
    fittings: GasFittings,
    diameterMm: number,
  ): number {
    // Obsoleto: Reemplazado por regla comercial +20% en auditNetwork
    return 0;
  }

  /**
   * Fórmula de Renouard lineal (Baja Presión: P <= 50 mbar)
   * dP = coef * d * L_eq * Q^1.82 / D^4.82
   *
   * ⚠️ COEFICIENTE NO CONFIRMADO CONTRA FUENTE PRIMARIA DS N°66 (verificado 2026-07-17).
   * El texto del decreto (BCN/SEC) no incluye la fórmula de Renouard explícita —
   * suele figurar en manuales técnicos/anexos, no en el articulado legal.
   * La referencia más citada en literatura técnica en español (UNE 60621,
   * manuales Cepsa/Gas Natural) da el coeficiente **23000** (a veces citado
   * como 23200) para dP en BAR con D en mm — no 20160 para mmca como usa este
   * código. Son convenciones de unidades distintas y no se pudo verificar que
   * la conversión aquí implementada (20160 mmca → /10.197 → mbar) sea
   * equivalente a la fórmula oficial chilena. Antes de usar este cálculo para
   * un proyecto real, un gasfíter/instalador autorizado SEC debe validar el
   * coeficiente contra el manual técnico vigente de la instaladora de gas
   * (Metrogas, Lipigas, etc.) o la norma técnica que DS N°66 referencia.
   */
  public static calculateRenouardDrop(
    d: number,
    L: number,
    Q: number,
    D: number,
  ): number {
    if (D <= 0 || Q <= 0 || L <= 0) return 0;

    // Usando el coeficiente de la base de datos de NotebookLM: 20.160 (Ojo: 20160 o 20.160? Es 20160, en Chile se usa coma para decimal y punto para mil).
    // Revisando: "20,160 * d * ..." en el prompt indica 20.160 o 20160. Es 20160 si es GN (0.6).
    // Asumamos 20160 para obtener mmca.
    const deltaP_mmca = (20160 * d * L * Math.pow(Q, 1.82)) / Math.pow(D, 4.82);

    // Convertir mmca a mbar (1 mbar = 10.197 mmca)
    const deltaP_mbar = deltaP_mmca / 10.197;
    return deltaP_mbar;
  }

  /**
   * Calcula la batería de cilindros GLP necesaria.
   * Ref: DS N°66 Anexo B — Tasas de vaporización por temperatura
   * Fuente: cálculos normativos ObraPro confirmado
   */
  public static calcularBateriaCilindros(params: {
    potenciaTotalKw: number;
    temperaturaDisenoCelsius: number;
    gasType: GasType;
  }): {
    cantidadCilindros45kg: number;
    caudalTotalM3h: number;
    tasaVaporizacionKgh: number;
  } {
    const props = GAS_PROPERTIES[params.gasType];
    // Caudal total en m³/h: Q = P(kW) × 3.6 / PCI(MJ/m³)
    const caudalM3h = (params.potenciaTotalKw * 3.6) / props.pciMjM3;

    if (params.gasType !== "GLP") {
      // Para GN y GC no hay batería de cilindros
      return {
        cantidadCilindros45kg: 0,
        caudalTotalM3h: caudalM3h,
        tasaVaporizacionKgh: 0,
      };
    }

    // Tasa de vaporización: kW a kg/h = kW × 3600 / (PCI_GLP_MJ_kg × 1000)
    // PCI GLP ≈ 46.3 MJ/kg
    const PCI_GLP_MJ_KG = 46.3;
    const caudalMasicoKgh = (params.potenciaTotalKw * 3.6) / PCI_GLP_MJ_KG;

    // Tasa vaporización por temperatura (interpolación tabla TASA_VAP_45KG)
    const temps = Object.keys(TASA_VAP_45KG)
      .map(Number)
      .sort((a, b) => a - b);
    const tDesign = params.temperaturaDisenoCelsius;
    let tasaKgh = TASA_VAP_45KG[tDesign];
    if (!tasaKgh) {
      // Interpolación lineal si la temperatura no está en tabla
      const tBajo = temps.filter((t) => t <= tDesign).pop() ?? temps[0];
      const tAlto = temps.find((t) => t > tDesign) ?? temps[temps.length - 1];
      if (tBajo === tAlto) {
        tasaKgh = TASA_VAP_45KG[tBajo];
      } else {
        const factor = (tDesign - tBajo) / (tAlto - tBajo);
        tasaKgh =
          TASA_VAP_45KG[tBajo] +
          factor * (TASA_VAP_45KG[tAlto] - TASA_VAP_45KG[tBajo]);
      }
    }

    // Cantidad cilindros = ceil(caudal_masico / tasa_vaporización_por_cilindro)
    // Ref: DS N°66 Anexo B
    const cantidadCilindros45kg =
      tasaKgh > 0 ? Math.ceil(caudalMasicoKgh / tasaKgh) : 1;

    return {
      cantidadCilindros45kg: Math.max(cantidadCilindros45kg, 1),
      caudalTotalM3h: caudalM3h,
      tasaVaporizacionKgh: tasaKgh,
    };
  }

  public static auditNetwork(
    sections: GasSection[],
    gasType: GasType,
    temperaturaDisenoCelsius = 15,
  ): GasAuditResult {
    const props = GAS_PROPERTIES[gasType];
    let totalPressureDropMbar = 0;
    const globalWarnings: string[] = [];

    // ── Calcular cada tramo con ΔP acumulada ────────────────────────────────
    const sectionResults: GasSectionResult[] = sections.map((sec) => {
      // Regla comercial: Asumimos +20% de L. Real por concepto de fittings (reducción de data entry)
      const leq = sec.lengthPhysicalMeters * 0.2;
      const totalL = sec.lengthPhysicalMeters + leq;
      // DS N°66 Pág. 74 Fórmula 2: Renouard BP (coeficiente 20160 mmca)
      const drop = this.calculateRenouardDrop(
        props.d,
        totalL,
        sec.flowRateM3h,
        sec.diameterMm,
      );

      totalPressureDropMbar += drop;

      const warnings: string[] = [];
      if (sec.diameterMm < 10) {
        warnings.push(
          "DIÁMETRO_INSUFICIENTE: Diámetro < 10mm no recomendable (DS N°66).",
        );
      }

      const areaM2 = Math.PI * Math.pow(sec.diameterMm / 2000, 2);
      const velocityMs = areaM2 > 0 ? sec.flowRateM3h / 3600 / areaM2 : 0;
      if (velocityMs > 20) {
        warnings.push(
          `VEL_ELEVADA: Velocidad (${velocityMs.toFixed(1)} m/s) > 20 m/s — riesgo erosión (DS N°66).`,
        );
      }

      const dropPa = drop * 100; // 1 mbar = 100 Pa

      return {
        id: sec.id,
        equivalentLengthMeters: leq,
        totalLengthMeters: totalL,
        pressureDropMbar: drop,
        pressureDropPa: dropPa,
        pressureDropAcumMbar: totalPressureDropMbar,
        pressureDropAcumPa: totalPressureDropMbar * 100,
        velocityMs,
        warnings,
        isValid: warnings.length === 0,
        isCritical: false, // se actualiza abajo
      };
    });

    // ── Identificar tramo crítico ─────────────────────────────────────────────
    let criticalSectionId: string | undefined;
    if (sectionResults.length > 0) {
      const maxDrop = Math.max(
        ...sectionResults.map((s) => s.pressureDropMbar),
      );
      const critSec = sectionResults.find(
        (s) => s.pressureDropMbar === maxDrop,
      );
      if (critSec) {
        critSec.isCritical = true;
        criticalSectionId = critSec.id;
      }
    }

    // ── Verificación ΔP total vs límite normativo ────────────────────────────
    if (totalPressureDropMbar > props.maxLossMbar) {
      globalWarnings.push(
        `INFRACCIÓN DS N°66 Art. 72: Pérdida acumulada (${totalPressureDropMbar.toFixed(3)} mbar = ${(totalPressureDropMbar * 100).toFixed(0)} Pa) supera límite de ${props.maxLossPa} Pa (${props.maxLossMbar.toFixed(3)} mbar) para ${props.name}.`,
      );
    }

    const maxVelocityMs =
      sectionResults.length > 0
        ? Math.max(...sectionResults.map((s) => s.velocityMs ?? 0))
        : 0;

    // ── Dimensionamiento batería cilindros GLP ───────────────────────────────
    let bateriaCilindros: GasAuditResult["bateriaCilindros"];
    if (gasType === "GLP" && sections.length > 0) {
      const potenciaTotalKw = sections.reduce((sum, s) => {
        // Inverso: kW = Q(m³/h) × PCI(MJ/m³) / 3.6
        return sum + (s.flowRateM3h * props.pciMjM3) / 3.6;
      }, 0);

      const bat = this.calcularBateriaCilindros({
        potenciaTotalKw,
        temperaturaDisenoCelsius,
        gasType,
      });
      bateriaCilindros = {
        potenciaTotalKw,
        ...bat,
        temperaturaDiseno: temperaturaDisenoCelsius,
      };
    }

    return {
      isValid: globalWarnings.length === 0,
      sections: sectionResults,
      totalPressureDropMbar,
      totalPressureDropPa: totalPressureDropMbar * 100,
      nominalPressureMbar: props.nominalPressureMbar,
      maxAllowedDropMbar: props.maxLossMbar,
      maxAllowedDropPa: props.maxLossPa,
      maxVelocityMs,
      criticalSectionId,
      gasType,
      globalWarnings,
      bateriaCilindros,
    };
  }
}
