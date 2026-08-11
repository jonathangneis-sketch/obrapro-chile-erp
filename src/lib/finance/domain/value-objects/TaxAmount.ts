import { Money } from "./Money";
import { Percentage } from "./Percentage";

export class TaxAmount {
  constructor(
    public readonly baseAmount: Money,
    public readonly taxRate: Percentage,
    public readonly type: 'IVA' | 'RETENCION_HONORARIOS' | 'PPM' | 'OTRO' = 'IVA'
  ) {}

  get calculatedAmount(): Money {
    return this.baseAmount.multiply(this.taxRate.toDecimal());
  }

  get totalAmount(): Money {
    // Si es impuesto que suma al neto (como el IVA)
    if (this.type === 'IVA') {
      return this.baseAmount.add(this.calculatedAmount);
    }
    // Si es retención, se resta del líquido, pero el "Monto Bruto" ya lo incluye.
    return this.baseAmount; 
  }
}
