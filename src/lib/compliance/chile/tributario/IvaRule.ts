import { TaxRule } from "../TaxRule";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";

export class IvaRule implements TaxRule {
  public readonly code = "IVA";
  public readonly name = "Impuesto al Valor Agregado";
  public readonly rate = IVA_TASA; // 19% — fuente única en kernel/constants/tributario
  public readonly effectiveFrom = new Date('1975-01-01'); // Histórico
  public readonly effectiveTo?: Date;
  public readonly authority = "SII";
  public readonly source = "DL 825, Ley sobre Impuesto a las Ventas y Servicios";
  public readonly version = "1.0";

  public isValidAt(date: Date): boolean {
    if (date < this.effectiveFrom) return false;
    if (this.effectiveTo && date > this.effectiveTo) return false;
    return true;
  }
}
