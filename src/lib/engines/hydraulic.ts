/**
 * DETERMINISTIC ENGINEERING ENGINE: HYDRAULIC (RIDDA Chile)
 * Architecture: Professional Systems Engineering
 * Standards: MOP / SISS Compliance V2.1
 */

export interface HydraulicInput {
  unidadesConsumo: number; // U.C.F. (Unidades de Consumo Fisico)
  longitudTramo: number;   // Metros
  material: 'Cobre' | 'PPR' | 'PEX' | 'PVC';
}

export interface HydraulicResult {
  qmp: number;             // Gasto Máximo Probable (L/min)
  qinst: number;           // Gasto Instalado (L/min)
  diametroSugeridoMm: number;
  perdidaCargaEstimada: number;
  isValid: boolean;
  warnings: string[];
  normativeReference: string;
}

export class HydraulicEngine {
  /**
   * Calculates Probable Maximum Flow (QMP) using the deterministic RIDDA formula:
   * QMP = 1.7391 * (ΣUCF)^0.6891
   */
  public static calculateQMP(unidadesConsumo: number): number {
    if (unidadesConsumo <= 0) return 0;
    // Formula oficial RIDDA para instalaciones domiciliarias
    return 1.7391 * Math.pow(unidadesConsumo, 0.6891);
  }

  /**
   * Performs full hydraulic audit of a section
   */
  public static audit(input: HydraulicInput): HydraulicResult {
    const { unidadesConsumo, longitudTramo, material } = input;
    const warnings: string[] = [];
    
    // 1. QMP (L/min)
    const qmp = this.calculateQMP(unidadesConsumo);
    
    // 2. Q. Inst (Instalado) - Simplificado para el motor (aprox 2.5 * QMP)
    const qinst = qmp * 2.5;

    // 3. Diameter Selection (Based on speed limits: 2.0 m/s for copper, 2.5 m/s for plastic)
    // Area = Q / V -> Diameter = sqrt(4 * Q / (PI * V))
    const speedLimit = material === 'Cobre' ? 2.0 : 2.5;
    const flowM3s = (qmp / 60) / 1000; // Convert L/min to m3/s
    const areaRequired = flowM3s / speedLimit;
    const internalDiameterM = Math.sqrt((4 * areaRequired) / Math.PI);
    const internalDiameterMm = internalDiameterM * 1000;

    // Commercial Sizing (Simplificado)
    const diameters = [13, 19, 25, 32, 38, 50, 63, 75];
    const suggestedDiameter = diameters.find(d => d >= internalDiameterMm) || 75;

    // 4. Pressure Loss (Hazen-Williams simplification)
    // ΔH = 10.67 * L * Q^1.85 / (C^1.85 * D^4.87)
    const roughness = material === 'Cobre' ? 140 : 150;
    const headLoss = (10.67 * longitudTramo * Math.pow(flowM3s, 1.85)) / 
                    (Math.pow(roughness, 1.85) * Math.pow(internalDiameterM, 4.87));

    if (headLoss > 5.0) { // Límite de pérdida admisible sugerido (5 m.c.a)
      warnings.push(`PÉRDIDA_ELEVADA: La pérdida de carga (${headLoss.toFixed(2)} mca) excede los límites recomendados.`);
    }

    return {
      qmp: Number(qmp.toFixed(3)),
      qinst: Number(qinst.toFixed(3)),
      diametroSugeridoMm: suggestedDiameter,
      perdidaCargaEstimada: Number(headLoss.toFixed(4)),
      isValid: warnings.length === 0,
      warnings,
      normativeReference: 'RIDDA - Anexo N°3 (MOP Chile)'
    };
  }
}
