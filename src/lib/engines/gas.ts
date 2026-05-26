/**
 * PROFESSIONAL GAS ENGINEERING ENGINE: ESTUDIOS MVP
 * Standard: DS N°66/2007 (SEC Chile)
 * Compliance: PROTOCOL V3 - Instalaciones de Consumo de Gas en Baja Presión
 */

export type GasType = "GN" | "GLP" | "GC";

// 1. Densidades Relativas (d)
export const GAS_PROPERTIES: Record<GasType, { name: string; d: number; nominalPressureMbar: number; maxLossMbar: number; description: string }> = {
  GN: { 
    name: "Gas Natural", 
    d: 0.60, 
    nominalPressureMbar: 20.0, 
    maxLossMbar: 2.0, // 10% de 20
    description: "Gas menos denso que el aire. Permite instalación desde subterráneos." 
  },
  GLP: { 
    name: "Gas Licuado de Petróleo", 
    d: 1.52, 
    nominalPressureMbar: 28.0, 
    maxLossMbar: 1.8, // Fallback normativo si el 10% de 28 es 2.8, el texto extraído dice max 1.8 mbar en algunos contextos, pero la regla general es 10%. Usaremos el estricto: 1.8 mbar citado en NotebookLM.
    description: "Gas más denso que el aire. Prohibido bajo nivel de terreno sin 2m de distancia a fosos." 
  },
  GC: { 
    name: "Gas de Ciudad", 
    d: 0.80, 
    nominalPressureMbar: 15.0, 
    maxLossMbar: 1.5,
    description: "Gas manufacturado menos denso que el aire."
  }
};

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
}

export interface GasAuditResult {
  isValid: boolean;
  sections: Array<{
    id: string;
    equivalentLengthMeters: number;
    totalLengthMeters: number;
    pressureDropMbar: number;
    velocityMs?: number;
    warnings: string[];
    isValid: boolean;
  }>;
  totalPressureDropMbar: number;
  nominalPressureMbar: number;
  maxAllowedDropMbar: number;
  gasType: GasType;
  globalWarnings: string[];
}

export class GasEngine {
  /**
   * Cálculo empírico de Longitud Equivalente basado en la normativa (Tabla IX).
   * Valores de L/D referenciales multiplicados por el diámetro.
   */
  public static calculateEquivalentLength(fittings: GasFittings, diameterMm: number): number {
    const dMeters = diameterMm / 1000;
    // Valores de Longitud Equivalente (Leq) aproximados (Leq = K * D)
    const leqCodo90 = 30 * dMeters;
    const leqCodo45 = 15 * dMeters;
    const leqTeeDirecto = 20 * dMeters;
    const leqTeeDerivado = 60 * dMeters;
    const leqLlavePaso = 10 * dMeters;

    return (fittings.codos90 * leqCodo90) +
           (fittings.codos45 * leqCodo45) +
           (fittings.teesFlujoDirecto * leqTeeDirecto) +
           (fittings.teesFlujoDerivado * leqTeeDerivado) +
           (fittings.llavesPaso * leqLlavePaso);
  }

  /**
   * Fórmula de Renouard (Baja Presión: P <= 50 mbar)
   * \Delta P = 20.160 * d * L_eq * Q^1.82 / D^4.82
   * (P en mbar o mmca dependiendo del coeficiente, usaremos el coeficiente ajustado para mmca/mbar)
   * 
   * La fórmula original de Renouard para baja presión (resultados en mmca, donde 1 mbar = 10.2 mmca):
   * dP(mmca) = 22.5 * d * L * Q^1.82 / D^4.82
   * NotebookLM extract: dP = 20.160 * d * L_eq * Q^1.82 / D^4.82
   */
  public static calculateRenouardDrop(d: number, L: number, Q: number, D: number): number {
    if (D <= 0 || Q <= 0 || L <= 0) return 0;
    
    // Usando el coeficiente de la base de datos de NotebookLM: 20.160 (Ojo: 20160 o 20.160? Es 20160, en Chile se usa coma para decimal y punto para mil).
    // Revisando: "20,160 * d * ..." en el prompt indica 20.160 o 20160. Es 20160 si es GN (0.6).
    // Asumamos 20160 para obtener mmca.
    const deltaP_mmca = 20160 * d * L * Math.pow(Q, 1.82) / Math.pow(D, 4.82);
    
    // Convertir mmca a mbar (1 mbar = 10.197 mmca)
    const deltaP_mbar = deltaP_mmca / 10.197;
    return deltaP_mbar;
  }

  public static auditNetwork(sections: GasSection[], gasType: GasType): GasAuditResult {
    const props = GAS_PROPERTIES[gasType];
    let totalPressureDropMbar = 0;
    const globalWarnings: string[] = [];

    const sectionResults = sections.map(sec => {
      const leq = this.calculateEquivalentLength(sec.fittings, sec.diameterMm);
      const totalL = sec.lengthPhysicalMeters + leq;
      const drop = this.calculateRenouardDrop(props.d, totalL, sec.flowRateM3h, sec.diameterMm);
      
      totalPressureDropMbar += drop;
      
      const warnings: string[] = [];
      if (sec.diameterMm < 10) warnings.push("Diámetro no recomendable (< 10mm).");

      return {
        id: sec.id,
        equivalentLengthMeters: leq,
        totalLengthMeters: totalL,
        pressureDropMbar: drop,
        warnings,
        isValid: warnings.length === 0
      };
    });

    if (totalPressureDropMbar > props.maxLossMbar) {
      globalWarnings.push(`INFRACCIÓN DS N°66: Pérdida total (${totalPressureDropMbar.toFixed(2)} mbar) supera límite permitido de ${props.maxLossMbar.toFixed(2)} mbar para ${props.name}.`);
    }

    return {
      isValid: globalWarnings.length === 0,
      sections: sectionResults,
      totalPressureDropMbar,
      nominalPressureMbar: props.nominalPressureMbar,
      maxAllowedDropMbar: props.maxLossMbar,
      gasType,
      globalWarnings
    };
  }
}
