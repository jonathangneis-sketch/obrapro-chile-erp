import { BaseEngineeringEngine } from "../engines/base.engine";
import {
  GasEngine,
  GasSection,
  GasAuditResult,
  GasType,
  GasFittingsLengthPolicy,
} from "../engines/gas";
import { BOMItemV1, ValidationResult } from "@/types/engineering";

export interface GasInputPayload {
  sections: GasSection[];
  gasType: GasType;
  /** Política declarada; un factor debe mostrarse como hipótesis de diseño. */
  fittingsPolicy?: GasFittingsLengthPolicy;
}

export class GasEngineAdapter extends BaseEngineeringEngine<
  GasInputPayload,
  GasAuditResult
> {
  validate(input: GasInputPayload): ValidationResult {
    const errors: string[] = [];
    if (!input || !input.sections || input.sections.length === 0) {
      errors.push("La red de gas no tiene tramos ingresados.");
    }
    input.sections.forEach((s) => {
      if (s.lengthPhysicalMeters <= 0)
        errors.push(`Tramo ${s.name}: Longitud inválida.`);
    });
    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  calculate(input: GasInputPayload): GasAuditResult {
    return GasEngine.auditNetwork(
      input.sections,
      input.gasType,
      15,
      input.fittingsPolicy,
    );
  }

  toBOM(output: GasAuditResult): BOMItemV1[] {
    const bom: BOMItemV1[] = [];
    output.sections.forEach((seg) => {
      bom.push({
        code: seg.id + "_pipe",
        description: `Tubería Gas Cobre/Acero Ø${seg.equivalentLengthMeters}mm`, // using as placeholder
        category: "Materiales Gas",
        quantity: seg.totalLengthMeters,
        unit: "m",
      });
    });
    return bom;
  }
}

export const gasAdapter = new GasEngineAdapter();
