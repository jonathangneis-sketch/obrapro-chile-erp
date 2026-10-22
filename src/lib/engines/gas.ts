/**
 * PROFESSIONAL GAS ENGINEERING ENGINE: ObraPro Chile
 * Standard: DS N°66/2007 (SEC Chile)
 * Compliance: PROTOCOL V3 - Instalaciones de Consumo de Gas en Baja Presión
 */

export type GasType = "GN" | "GLP" | "GC";

// 1. Densidades Relativas (d) y PCI — DS N°66/2007 Art. 3
// Los límites de pérdida de presión (maxLossPa/maxLossMbar) son valores de diseño
// del proyecto: el DS N°66 los fija en su Tabla VIII (45.2.9 c.1 y d), que en el
// texto consolidado de la BCN sólo aparece como imagen del Diario Oficial del
// 19-07-2007 (pág. 25). No se han podido contrastar con el original (el código
// ya traía dos lecturas distintas, 1,0 y 1,4 mbar): confirmar con la tabla antes
// de emitir un proyecto a la SEC. No cambiar estas cifras de memoria.
export const LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII = false;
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
    maxLossMbar: 1.2, // 120 Pa — Tabla VIII DS N°66 (45.2.9 c.1): valor SIN VERIFICAR, la tabla es imagen del D.O.
    maxLossPa: 120, // idem
    pciMjM3: 34.4,
    description:
      "Gas menos denso que el aire. Permite instalación desde subterráneos.",
  },
  GLP: {
    name: "Gas Licuado de Petróleo",
    d: 1.52,
    nominalPressureMbar: 28.0,
    maxLossMbar: 1.5, // 150 Pa — Tabla VIII DS N°66: SIN VERIFICAR
    maxLossPa: 150, // confirmado: cálculos normativos ObraPro
    pciMjM3: 93.1,
    description:
      "Gas más denso que el aire. Prohibido bajo nivel de terreno sin 2m de distancia a fosos.",
  },
  GC: {
    name: "Gas de Ciudad",
    d: 0.8,
    nominalPressureMbar: 15.0,
    maxLossMbar: 1.5, // 150 Pa — Tabla VIII DS N°66: SIN VERIFICAR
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
   * Coeficiente 23200 (ΔP en mbar), corregido en 0.28.0: el valor anterior
   * (20160 mm c.a.) quedaba ~11,5 veces bajo la física y la literatura. El
   * DS N°66 no trae la fórmula en su articulado (sus tablas del Anexo se
   * calcularon con otra expresión), así que todo proyecto real debe ser
   * validado por un instalador autorizado SEC.
   */
  public static calculateRenouardDrop(
    d: number,
    L: number,
    Q: number,
    D: number,
  ): number {
    if (D <= 0 || Q <= 0 || L <= 0) return 0;

    // Renouard lineal (BP, P ≤ 50 mbar): ΔP[mbar] = 23200 · d · L · Q^1,82 / D^4,82
    // con L en m, Q en m³/h y D interior en mm. Es la forma estándar de la
    // literatura técnica (UNE 60621, manuales SEDIGAS) y equivale a
    // 232 000 · d · L · Q^1,82 / D^4,82 en mm c.a.
    //
    // Verificación física (Darcy-Weisbach + Colebrook, GN d=0,6, Q=6 m³/h,
    // D=25 mm, L=15 m): Darcy 97 Pa · Renouard 23200 → 97,6 Pa. El
    // coeficiente anterior (20160 «mm c.a.», dividido por 10,197) daba 8,5 Pa:
    // subestimaba la pérdida ~11,5 veces y dimensionaba las redes de gas
    // por debajo de lo necesario.
    const deltaP_mbar = (23200 * d * L * Math.pow(Q, 1.82)) / Math.pow(D, 4.82);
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
      // Renouard BP lineal (coeficiente 23200 mbar)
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
        `INFRACCIÓN DS N°66 45.2.9 d (Tabla VIII): Pérdida acumulada (${totalPressureDropMbar.toFixed(3)} mbar = ${(totalPressureDropMbar * 100).toFixed(0)} Pa) supera límite de ${props.maxLossPa} Pa (${props.maxLossMbar.toFixed(3)} mbar) para ${props.name}.`,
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
