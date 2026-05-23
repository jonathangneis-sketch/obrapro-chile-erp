/**
 * DETERMINISTIC ENGINEERING ENGINE: THERMAL (OGUC Art. 4.1.10)
 * Architecture: Professional Systems Engineering
 * Standards: MINVU Chile Compliance V1.8
 */

export interface MaterialLayer {
  name: string;
  thicknessMeters: number;
  conductivityWmk: number; // Lambda (W/mK)
}

export interface ThermalAuditInput {
  layers: MaterialLayer[];
  thermalZone: number; // 1 to 7 (Chilean Zones)
  orientation: 'N' | 'S' | 'E' | 'O';
}

export interface ThermalResult {
  totalResistanceR: number; // m2K/W
  transmitanciaU: number;  // W/m2K
  uLimit: number;          // Limit for the zone
  isCompliant: boolean;
  warnings: string[];
  normativeReference: string;
}

export class ThermalEngine {
  // Limites oficiales de Transmitancia Térmica (U) por Zona (OGUC Art. 4.1.10) - TECHUMBRES
  private static readonly LIMITS_ROOF = {
    1: 0.84, 2: 0.60, 3: 0.47, 4: 0.38, 5: 0.33, 6: 0.28, 7: 0.25
  };

  // Limites oficiales para MUROS
  private static readonly LIMITS_WALL = {
    1: 4.0, 2: 3.0, 3: 1.9, 4: 1.7, 5: 1.6, 6: 1.1, 7: 0.6
  };

  private static readonly RSI = 0.12; // Resistencia superficial interior
  private static readonly RSE = 0.04; // Resistencia superficial exterior

  /**
   * Performs a thermal audit of a constructive element
   */
  public static audit(input: ThermalAuditInput): ThermalResult {
    const { layers, thermalZone } = input;
    const warnings: string[] = [];

    // 1. Calculate Total Resistance (RT = Rsi + Σ(e/λ) + Rse)
    let conductiveResistance = 0;
    layers.forEach(layer => {
      if (layer.conductivityWmk > 0) {
        conductiveResistance += (layer.thicknessMeters / layer.conductivityWmk);
      }
    });

    const totalResistanceR = this.RSI + conductiveResistance + this.RSE;

    // 2. Transmitancia Térmica (U = 1/RT)
    const transmitanciaU = 1 / totalResistanceR;

    // 3. Compliance Check
    // @ts-ignore
    const uLimit = this.LIMITS_ROOF[thermalZone as keyof typeof this.LIMITS_ROOF] || 0.47;
    const isCompliant = transmitanciaU <= uLimit;

    if (!isCompliant) {
      warnings.push(`EXCEDE_TRANSMITANCIA: El valor calculado (${transmitanciaU.toFixed(2)}) supera el límite de la Zona ${thermalZone} (${uLimit}).`);
    }

    return {
      totalResistanceR: Number(totalResistanceR.toFixed(3)),
      transmitanciaU: Number(transmitanciaU.toFixed(3)),
      uLimit,
      isCompliant,
      warnings,
      normativeReference: 'OGUC Art. 4.1.10 (MINVU Chile)'
    };
  }
}
