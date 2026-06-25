/**
 * PROFESSIONAL THERMAL ENGINEERING ENGINE: ObraPro Chile
 * Standard: OGUC Art. 4.1.10 / NCh 853 / Reglamentación Térmica 2025-2026
 * Compliance: PROTOCOL V3 - Zonificación Climática e Infiltraciones (CEV)
 */

export type ZonaClimatica = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

// Parámetros Base de Cálculo (NCh 853 / Res Exenta N°1802)
export const CONDICIONES_INTERIORES = {
  tempIntC: 19.0,
  humedadRelativaIntPct: 75,
};

export const RESISTENCIAS_SUPERFICIALES = {
  rsi_techo: 0.10, // m²K/W
  rsi_muro: 0.13,
  rsi_piso_ventilado: 0.17,
  rse: 0.04, // m²K/W
};

export const CONDUCTIVIDAD_TERRENO = {
  lambda_g: 2.0 // W/mK
};

// Límites de Transmitancia Térmica U máximos (Referencia OGUC)
export const ZONAS_CLIMATICAS_OGUC: Record<ZonaClimatica, { techo: number; muro: number; pisoVentilado: number; puertasOpacas: number; ventanas: number }> = {
  A: { techo: 0.84, muro: 2.10, pisoVentilado: 3.60, puertasOpacas: 3.00, ventanas: 5.80 },
  B: { techo: 0.47, muro: 0.80, pisoVentilado: 0.70, puertasOpacas: 1.70, ventanas: 3.60 },
  C: { techo: 0.47, muro: 0.80, pisoVentilado: 0.87, puertasOpacas: 1.70, ventanas: 3.60 },
  D: { techo: 0.38, muro: 0.60, pisoVentilado: 0.60, puertasOpacas: 1.70, ventanas: 3.00 },
  E: { techo: 0.33, muro: 0.60, pisoVentilado: 0.60, puertasOpacas: 1.70, ventanas: 2.40 },
  F: { techo: 0.28, muro: 0.45, pisoVentilado: 0.50, puertasOpacas: 1.70, ventanas: 2.40 },
  G: { techo: 0.28, muro: 0.40, pisoVentilado: 0.39, puertasOpacas: 1.70, ventanas: 2.40 },
  H: { techo: 0.25, muro: 0.30, pisoVentilado: 0.32, puertasOpacas: 1.70, ventanas: 2.40 },
  I: { techo: 0.25, muro: 0.35, pisoVentilado: 0.32, puertasOpacas: 1.70, ventanas: 2.40 },
};

export interface MaterialLayer {
  id: string;
  name: string;
  thicknessMeters: number;
  conductivityLambda: number; // W/mK
}

export interface ThermalComplex {
  id: string;
  name: string;
  type: "techo" | "muro" | "pisoVentilado" | "puertasOpacas" | "ventanas";
  layers: MaterialLayer[];
  rsi: number; // Resistencia superficial interior (m2K/W)
  rse: number; // Resistencia superficial exterior (m2K/W)
}

export interface ThermalAuditResult {
  isValid: boolean;
  complexResults: Array<{
    id: string;
    type: ThermalComplex['type'];
    rtTotal: number;
    uValue: number;
    uMaxAllowed: number;
    isValid: boolean;
    warnings: string[];
  }>;
  zonaClimatica: ZonaClimatica;
  globalWarnings: string[];
}

export class ThermalEngine {
  /**
   * Cálculo de Resistencia Térmica Total (Rt) y Transmitancia (U) - NCh 853
   * Rt = Rsi + Sum(e / lambda) + Rse
   * U = 1 / Rt
   */
  public static calculateTransmitance(complex: ThermalComplex): { rtTotal: number; uValue: number } {
    let sumR = 0;
    for (const layer of complex.layers) {
      if (layer.conductivityLambda > 0) {
        sumR += layer.thicknessMeters / layer.conductivityLambda;
      }
    }
    const rtTotal = complex.rsi + sumR + complex.rse;
    const uValue = rtTotal > 0 ? 1 / rtTotal : 0;
    
    return { rtTotal, uValue };
  }

  public static auditProject(complexes: ThermalComplex[], zona: ZonaClimatica): ThermalAuditResult {
    const limits = ZONAS_CLIMATICAS_OGUC[zona];
    const globalWarnings: string[] = [];
    let allValid = true;

    const complexResults = complexes.map(comp => {
      const { rtTotal, uValue } = this.calculateTransmitance(comp);
      const uMaxAllowed = limits[comp.type];
      
      const warnings: string[] = [];
      const isValid = uValue <= uMaxAllowed;
      
      if (!isValid) {
        allValid = false;
        warnings.push(`INFRACCIÓN OGUC 4.1.10: Transmitancia U (${uValue.toFixed(2)} W/m²K) supera límite de ${uMaxAllowed.toFixed(2)} W/m²K para Zona ${zona}.`);
      }

      return {
        id: comp.id,
        type: comp.type,
        rtTotal,
        uValue,
        uMaxAllowed,
        isValid,
        warnings
      };
    });

    if (!allValid) {
      globalWarnings.push("Existen complejos estructurales que no cumplen con los estándares de Eficiencia Energética (OGUC 4.1.10).");
    }

    return {
      isValid: allValid,
      complexResults,
      zonaClimatica: zona,
      globalWarnings
    };
  }
}
