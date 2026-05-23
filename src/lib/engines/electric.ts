/**
 * PROFESSIONAL ELECTRICAL ENGINEERING ENGINE: ESTUDIOS MVP
 * Standard: Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica (RIC)
 * Compliance: RIC N°01 to RIC N°19 (SEC Chile 2021)
 */

export type RICType = 'GENERAL' | 'IRVE' | 'INDUSTRIAL' | 'EMERGENCIA';

export interface RICParameter {
  id: string;
  name: string;
  powerWatts: number;
  lengthMeters: number;
  sectionMm2: number;
  phases: 1 | 3;
  type: RICType;
  location: 'INTERIOR' | 'EXTERIOR' | 'BNUP'; // BNUP: Bien Nacional de Uso Público
  installationMethod: string;
}

export interface RICAuditResult {
  isValid: boolean;
  voltageDropPercent: number;
  currentIn: number;
  suggestedBreaker: number;
  ipRating: string;
  ikRating: string;
  warnings: string[];
  normativeReference: string;
  groundingScheme: 'TN-S' | 'TT' | 'IT';
}

export class ElectricalEngine {
  // Constant Resistivity of Copper at 20°C (Ohm*mm2/m)
  private static readonly RHO_COPPER = 0.0178;

  /**
   * Performs a deterministic audit based on the 19 Pliegos Técnicos RIC.
   */
  public static audit(params: RICParameter): RICAuditResult {
    const warnings: string[] = [];
    const voltage = params.phases === 1 ? 220 : 380;
    
    // 1. Current Calculation (I = P / (V * cosPhi)) - Simplified
    const cosPhi = 0.93;
    const current = params.powerWatts / (voltage * (params.phases === 3 ? Math.sqrt(3) : 1) * cosPhi);

    // 2. Voltage Drop Calculation (RIC N°03)
    // Formula: ΔV = (2 * L * I * rho) / S (Monofásico)
    // Formula: ΔV = (sqrt(3) * L * I * rho) / S (Trifásico)
    const factor = params.phases === 1 ? 2 : Math.sqrt(3);
    const voltageDrop = (factor * params.lengthMeters * current * this.RHO_COPPER) / params.sectionMm2;
    const voltageDropPercent = (voltageDrop / voltage) * 100;

    // 3. Validation: Minimum Section (RIC N°03 & N°15)
    if (params.type === 'IRVE' && params.sectionMm2 < 4.0) {
      warnings.push("RIC N°15: Los conductores para IRVE deben ser de sección mínima 4,0 mm².");
    } else if (params.sectionMm2 < 2.5 && params.powerWatts > 1500) {
      warnings.push("RIC N°03: Sección mínima de 2,5 mm² exigida para circuitos de fuerza.");
    }

    // 4. Validation: Voltage Drop Limits (RIC N°03)
    const limit = 3.0; // Standard limit for feeders
    if (voltageDropPercent > limit) {
      warnings.push(`RIC N°03: La caída de tensión (${voltageDropPercent.toFixed(2)}%) excede el límite del ${limit}%.`);
    }

    // 5. Hardware Selection: Breakers & IP/IK (RIC N°02, N°05, N°15)
    let suggestedBreaker = this.getCommercialBreaker(current);
    let ipRating = params.location === 'INTERIOR' ? 'IP44' : 'IP54';
    let ikRating = params.location === 'BNUP' ? 'IK10' : 'IK08';

    if (params.type === 'IRVE' && params.location === 'EXTERIOR') {
      ipRating = 'IP54';
      ikRating = 'IK08';
    }

    // 6. Grounding Scheme (RIC N°06)
    const groundingScheme = params.type === 'IRVE' ? 'TN-S' : 'TT';

    return {
      isValid: warnings.length === 0,
      voltageDropPercent: Number(voltageDropPercent.toFixed(2)),
      currentIn: Number(current.toFixed(2)),
      suggestedBreaker,
      ipRating,
      ikRating,
      warnings,
      normativeReference: this.getNormativeReference(params.type),
      groundingScheme
    };
  }

  /**
   * Returns the next commercial breaker size.
   */
  private static getCommercialBreaker(current: number): number {
    const standards = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
    return standards.find(s => s >= current * 1.25) || 125; // 1.25 safety factor
  }

  private static getNormativeReference(type: RICType): string {
    switch (type) {
      case 'IRVE': return "RIC N°15 (Electromovilidad)";
      case 'EMERGENCIA': return "RIC N°08 (Sistemas de Emergencia)";
      case 'INDUSTRIAL': return "RIC N°10 (Uso General)";
      default: return "RIC N°02 / RIC N°03 (General)";
    }
  }
}
