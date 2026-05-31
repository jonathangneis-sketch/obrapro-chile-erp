import { BaseEngineeringEngine } from "../engines/base.engine";
import { ElectricalEngine, RICTableroInput, TableroAuditResult, RICCircuitInput } from "../engines/electric";
import { BOMItemV1, ValidationResult } from "@/types/engineering";

export class ElectricalEngineAdapter extends BaseEngineeringEngine<RICTableroInput, TableroAuditResult> {
  validate(input: RICTableroInput): ValidationResult {
    const errors: string[] = [];
    if (!input.circuits || input.circuits.length === 0) {
      errors.push("El tablero no contiene circuitos.");
    }
    input.circuits.forEach((c: RICCircuitInput) => {
      if (c.powerWatts < 0) errors.push(`Circuito ${c.name}: Potencia inválida.`);
      if (c.lengthMeters < 0) errors.push(`Circuito ${c.name}: Largo inválido.`);
    });
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  calculate(input: RICTableroInput): TableroAuditResult {
    return ElectricalEngine.auditTablero(input);
  }

  toBOM(output: TableroAuditResult): BOMItemV1[] {
    const bom: BOMItemV1[] = [];
    output.circuitResults.forEach((c) => {
       bom.push({
         code: c.circuitId + "_cable",
         description: `Cable`,
         category: "Materiales",
         quantity: 1, 
         unit: "m"
       });
    });
    return bom;
  }
}

export const electricalAdapter = new ElectricalEngineAdapter();
