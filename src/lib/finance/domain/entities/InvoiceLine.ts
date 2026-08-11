import { Money } from "../value-objects/Money";
import { TaxAmount } from "../value-objects/TaxAmount";
import { FinancialAllocation } from "../allocations/FinancialAllocation";

export class InvoiceLine {
  constructor(
    private readonly _id: string,
    private readonly _productServiceCode: string,
    private readonly _description: string,
    private readonly _quantity: number,
    private readonly _unit: string,
    private readonly _unitPrice: Money, // Precio unitario (usualmente neto)
    private readonly _netAmount: Money,
    private readonly _taxAmount: TaxAmount,
    private readonly _allocations: FinancialAllocation[] = []
  ) {
    if (this._quantity <= 0) {
      throw new Error("Quantity must be greater than zero");
    }
    // Verificación de integridad básica de la línea
    const expectedNet = this._unitPrice.amount * this._quantity;
    if (Math.abs(expectedNet - this._netAmount.amount) > 1) { // Tolerancia de 1 peso por redondeos
      throw new Error(`Line net amount mismatch. Expected ~${expectedNet}, got ${this._netAmount.amount}`);
    }
    
    // Verificación de allocations
    const totalAllocated = this._allocations.reduce((sum, alloc) => sum + alloc.amount.amount, 0);
    if (this._allocations.length > 0 && Math.abs(totalAllocated - this._netAmount.amount) > 1) {
       throw new Error(`Allocations do not match net amount. Allocated: ${totalAllocated}, Net: ${this._netAmount.amount}`);
    }
  }

  get id(): string { return this._id; }
  get productServiceCode(): string { return this._productServiceCode; }
  get description(): string { return this._description; }
  get quantity(): number { return this._quantity; }
  get unit(): string { return this._unit; }
  get unitPrice(): Money { return this._unitPrice; }
  get netAmount(): Money { return this._netAmount; }
  get taxAmount(): TaxAmount { return this._taxAmount; }
  get allocations(): ReadonlyArray<FinancialAllocation> { return this._allocations; }
  
  get totalAmount(): Money {
    return this._netAmount.add(this._taxAmount.calculatedAmount);
  }
}
