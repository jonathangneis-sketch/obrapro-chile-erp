import { BOMItemV1, ValidationResult } from "@/types/engineering";

export abstract class BaseEngineeringEngine<I, O> {
  abstract validate(input: I): ValidationResult;
  abstract calculate(input: I): O;
  abstract toBOM(output: O): BOMItemV1[];

  /**
   * Ejecuta el motor técnico con protecciones de validación.
   */
  public execute(input: I): O {
    const validation = this.validate(input);
    if (!validation.isValid) {
      throw new Error(`Engine Validation Failed: ${validation.errors.join(", ")}`);
    }
    return this.calculate(input);
  }
}
