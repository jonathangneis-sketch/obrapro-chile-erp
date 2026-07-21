/**
 * PROFESSIONAL THERMAL ENGINEERING ENGINE: ObraPro Chile
 * Standard: OGUC Art. 4.1.10 (DS N°15 MINVU, D.O. 27-may-2024, vigente desde 28-nov-2025)
 * Compliance: PROTOCOL V3 - Zonificación Climática e Infiltraciones (CEV)
 *
 * Verificado 2026-07-17 contra la presentación oficial MINVU "Actualización
 * Art.4.1.10 OGUC" (tabla de Transmitancia térmica máxima Techo/Muro/P.vent.
 * por Zona Térmica A-I): los valores de techo, muro y piso ventilado de
 * ZONAS_CLIMATICAS_OGUC coinciden exactamente con la tabla vigente para las
 * 9 zonas. Corrección de una revisión anterior de este audit que había
 * comparado erróneamente contra la tabla antigua de 7 zonas (derogada).
 *
 * Puertas y ventanas: el estándar vigente NO usa un U máximo único por zona.
 * - Puertas: el U máximo varía además por uso (RESIDENCIAL vs EDUCACIÓN/SALUD).
 *   Solo se confirmó Zona A: Residencial=1,70 W/m²K, Educación/Salud=2,00 W/m²K
 *   (puertasOpacas de esta tabla usa el valor Residencial). Zonas B-I no
 *   verificadas individualmente — se mantiene 1,7 como aproximación.
 * - Ventanas (uso RESIDENCIAL): el estándar vigente NO es un U máximo por
 *   zona, sino una matriz de % máximo de superficie vidriada por orientación
 *   (Norte/Oriente-Poniente/Sur/Ohomogéneo) vs. U de la ventana — 12 columnas
 *   de U por 4 orientaciones por cada una de las 9 zonas. El campo `ventanas`
 *   de esta tabla es una simplificación (U máximo único) que NO refleja el
 *   mecanismo real de cumplimiento para uso residencial y debe tratarse como
 *   una referencia aproximada, no como el criterio normativo aplicable.
 */

export type ZonaClimatica = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

// Parámetros Base de Cálculo (NCh 853 / Res Exenta N°1802)
export const CONDICIONES_INTERIORES = {
  tempIntC: 19.0,
  humedadRelativaIntPct: 75,
};

export const RESISTENCIAS_SUPERFICIALES = {
  rsi_techo: 0.1, // m²K/W
  rsi_muro: 0.13,
  rsi_piso_ventilado: 0.17,
  rse: 0.04, // m²K/W
};

export const CONDUCTIVIDAD_TERRENO = {
  lambda_g: 2.0, // W/mK
};

// Límites de Transmitancia Térmica U máximos (Referencia OGUC)
export const ZONAS_CLIMATICAS_OGUC: Record<
  ZonaClimatica,
  {
    techo: number;
    muro: number;
    pisoVentilado: number;
    puertasOpacas: number;
    ventanas: number;
  }
> = {
  A: {
    techo: 0.84,
    muro: 2.1,
    pisoVentilado: 3.6,
    // Corregido: tabla oficial MINVU muestra 1,70 (Residencial) / 2,00 (Educación-Salud)
    // para Zona A — el valor anterior (3.0) no coincide con ninguno de los dos.
    puertasOpacas: 1.7,
    ventanas: 5.8,
  },
  B: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.7,
    puertasOpacas: 1.7,
    ventanas: 3.6,
  },
  C: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.87,
    puertasOpacas: 1.7,
    ventanas: 3.6,
  },
  D: {
    techo: 0.38,
    muro: 0.6,
    pisoVentilado: 0.6,
    puertasOpacas: 1.7,
    ventanas: 3.0,
  },
  E: {
    techo: 0.33,
    muro: 0.6,
    pisoVentilado: 0.6,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  F: {
    techo: 0.28,
    muro: 0.45,
    pisoVentilado: 0.5,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  G: {
    techo: 0.28,
    muro: 0.4,
    pisoVentilado: 0.39,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  H: {
    techo: 0.25,
    muro: 0.3,
    pisoVentilado: 0.32,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
  I: {
    techo: 0.25,
    muro: 0.35,
    pisoVentilado: 0.32,
    puertasOpacas: 1.7,
    ventanas: 2.4,
  },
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
    type: ThermalComplex["type"];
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
  public static calculateTransmitance(complex: ThermalComplex): {
    rtTotal: number;
    uValue: number;
  } {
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

  public static auditProject(
    complexes: ThermalComplex[],
    zona: ZonaClimatica,
  ): ThermalAuditResult {
    const limits = ZONAS_CLIMATICAS_OGUC[zona];
    const globalWarnings: string[] = [];
    let allValid = true;

    const complexResults = complexes.map((comp) => {
      const { rtTotal, uValue } = this.calculateTransmitance(comp);
      const uMaxAllowed = limits[comp.type];

      const warnings: string[] = [];
      const isValid = uValue <= uMaxAllowed;

      if (!isValid) {
        allValid = false;
        warnings.push(
          `INFRACCIÓN OGUC 4.1.10: Transmitancia U (${uValue.toFixed(2)} W/m²K) supera límite de ${uMaxAllowed.toFixed(2)} W/m²K para Zona ${zona}.`,
        );
      }

      return {
        id: comp.id,
        type: comp.type,
        rtTotal,
        uValue,
        uMaxAllowed,
        isValid,
        warnings,
      };
    });

    if (!allValid) {
      globalWarnings.push(
        "Existen complejos estructurales que no cumplen con los estándares de Eficiencia Energética (OGUC 4.1.10).",
      );
    }

    return {
      isValid: allValid,
      complexResults,
      zonaClimatica: zona,
      globalWarnings,
    };
  }
}
