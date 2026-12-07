import { InvoiceId, OrganizationId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";
import { DocumentNumber } from "../value-objects/DocumentNumber";
import { TaxAmount } from "../value-objects/TaxAmount";
import { RUT } from "../value-objects/Ids";
import { DTEStatusSII, CommercialStatus } from "../enums/DocumentStatus";
import { PaymentStatus } from "../enums/PaymentStatus";
import { InvoiceLine } from "./InvoiceLine";

/**
 * Factura DTE Chile (Emitida o Recibida) - Rich Domain Model
 */
export class Invoice {
  private _siiStatus: DTEStatusSII;
  private _commercialStatus: CommercialStatus;
  private _paymentStatus: PaymentStatus;
  private _lines: InvoiceLine[];

  constructor(
    private readonly _id: InvoiceId,
    private readonly _organizationId: OrganizationId,
    private readonly _type: 'EMITIDA_VENTA' | 'RECIBIDA_COMPRA',
    private readonly _documentType: 33 | 34 | 39 | 56 | 61, // Códigos DTE SII
    private readonly _documentNumber: DocumentNumber,
    private readonly _emisorRUT: RUT,
    private readonly _receptorRUT: RUT,
    private readonly _emisorRazonSocial: string,
    private readonly _receptorRazonSocial: string,
    private readonly _issueDate: Date,
    private readonly _dueDate: Date,
    
    // Tributario
    private readonly _netAmount: Money,
    private readonly _taxAmount: TaxAmount,
    private readonly _exemptAmount: Money,
    
    // Estados Iniciales
    siiStatus: DTEStatusSII,
    commercialStatus: CommercialStatus,
    paymentStatus: PaymentStatus = PaymentStatus.PENDIENTE,
    
    // Líneas
    lines: InvoiceLine[] = []
  ) {
    this._siiStatus = siiStatus;
    this._commercialStatus = commercialStatus;
    this._paymentStatus = paymentStatus;
    this._lines = [...lines];

    this.validateTotals();
  }

  // Getters para proteger las invariantes
  get id(): InvoiceId { return this._id; }
  get organizationId(): OrganizationId { return this._organizationId; }
  get type(): 'EMITIDA_VENTA' | 'RECIBIDA_COMPRA' { return this._type; }
  get documentType(): number { return this._documentType; }
  get documentNumber(): DocumentNumber { return this._documentNumber; }
  get emisorRUT(): RUT { return this._emisorRUT; }
  get receptorRUT(): RUT { return this._receptorRUT; }
  get emisorRazonSocial(): string { return this._emisorRazonSocial; }
  get receptorRazonSocial(): string { return this._receptorRazonSocial; }
  get issueDate(): Date { return this._issueDate; }
  get dueDate(): Date { return this._dueDate; }
  get netAmount(): Money { return this._netAmount; }
  get taxAmount(): TaxAmount { return this._taxAmount; }
  get exemptAmount(): Money { return this._exemptAmount; }
  get siiStatus(): DTEStatusSII { return this._siiStatus; }
  get commercialStatus(): CommercialStatus { return this._commercialStatus; }
  get paymentStatus(): PaymentStatus { return this._paymentStatus; }
  get lines(): ReadonlyArray<InvoiceLine> { return this._lines; }

  get totalAmount(): Money {
    return this._netAmount.add(this._taxAmount.calculatedAmount).add(this._exemptAmount);
  }

  public addLine(line: InvoiceLine): void {
    this._lines.push(line);
    this.validateTotals();
  }

  public acceptCommercial(): void {
    if (this._commercialStatus === CommercialStatus.RECHAZADO_COMERCIALMENTE) {
      throw new Error("Cannot accept an already rejected invoice");
    }
    this._commercialStatus = CommercialStatus.APROBADO_COMERCIALMENTE;
  }

  public rejectCommercial(reason: string): void {
    void reason;
    if (this._commercialStatus === CommercialStatus.APROBADO_COMERCIALMENTE) {
       throw new Error("Cannot reject an already accepted invoice");
    }
    this._commercialStatus = CommercialStatus.RECHAZADO_COMERCIALMENTE;
  }

  private validateTotals(): void {
    if (this._lines.length === 0) return; // Permite crear header y luego agregar lineas

    const sumNet = this._lines.reduce((sum, line) => sum + line.netAmount.amount, 0);
    if (Math.abs(sumNet - this._netAmount.amount) > 1) { // 1 peso de tolerancia
      throw new Error(`Invoice lines net sum (${sumNet}) does not match header net amount (${this._netAmount.amount})`);
    }

    const sumTax = this._lines.reduce((sum, line) => sum + line.taxAmount.calculatedAmount.amount, 0);
    if (Math.abs(sumTax - this._taxAmount.calculatedAmount.amount) > 1) {
      throw new Error(`Invoice lines tax sum (${sumTax}) does not match header tax amount (${this._taxAmount.calculatedAmount.amount})`);
    }
  }
}
