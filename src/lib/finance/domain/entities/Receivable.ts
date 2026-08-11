import { ReceivableId, PayableId, OrganizationId, ProjectId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";
import { PaymentStatus } from "../enums/PaymentStatus";

/**
 * Cuenta por Cobrar (Derecho de cobro a un cliente/mandante)
 */
export class Receivable {
  private _pendingAmount: Money;
  private _status: PaymentStatus;

  constructor(
    private readonly _id: ReceivableId,
    private readonly _organizationId: OrganizationId,
    private readonly _projectId: ProjectId, // Obra que generó el derecho
    private readonly _sourceDocumentId: string, // ID del EDP o Factura que lo originó
    private readonly _sourceDocumentType: 'PAYMENT_CERTIFICATE' | 'INVOICE',
    private readonly _totalAmount: Money,
    private readonly _dueDate: Date,
    pendingAmount: Money,
    status: PaymentStatus
  ) {
    if (pendingAmount.amount > _totalAmount.amount) {
      throw new Error("Pending amount cannot be greater than total amount");
    }
    this._pendingAmount = pendingAmount;
    this._status = status;
    this.recalculateStatus();
  }

  get id(): ReceivableId { return this._id; }
  get organizationId(): OrganizationId { return this._organizationId; }
  get projectId(): ProjectId { return this._projectId; }
  get sourceDocumentId(): string { return this._sourceDocumentId; }
  get sourceDocumentType(): 'PAYMENT_CERTIFICATE' | 'INVOICE' { return this._sourceDocumentType; }
  get totalAmount(): Money { return this._totalAmount; }
  get pendingAmount(): Money { return this._pendingAmount; }
  get dueDate(): Date { return this._dueDate; }
  get status(): PaymentStatus { return this._status; }

  get isOverdue(): boolean {
    return this._status !== PaymentStatus.PAGADO_TOTAL && this._dueDate < new Date();
  }

  public registerPayment(amount: Money): void {
    if (amount.amount <= 0) throw new Error("Payment amount must be positive");
    if (amount.amount > this._pendingAmount.amount) {
      throw new Error(`Cannot pay ${amount.amount}, pending amount is only ${this._pendingAmount.amount}`);
    }

    this._pendingAmount = new Money(this._pendingAmount.amount - amount.amount, this._totalAmount.currency);
    this.recalculateStatus();
  }

  private recalculateStatus(): void {
    if (this._pendingAmount.amount === 0) {
      this._status = PaymentStatus.PAGADO_TOTAL;
    } else if (this._pendingAmount.amount < this._totalAmount.amount) {
      this._status = PaymentStatus.PAGADO_PARCIAL;
    } else {
      this._status = PaymentStatus.PENDIENTE;
    }
  }
}

/**
 * Cuenta por Pagar (Obligación de pago a un proveedor/subcontratista)
 */
export class Payable {
  private _pendingAmount: Money;
  private _status: PaymentStatus;

  constructor(
    private readonly _id: PayableId,
    private readonly _organizationId: OrganizationId,
    private readonly _sourceDocumentId: string, // ID de la Factura de compra
    private readonly _sourceDocumentType: 'INVOICE',
    private readonly _totalAmount: Money,
    private readonly _dueDate: Date,
    pendingAmount: Money,
    status: PaymentStatus
  ) {
    if (pendingAmount.amount > _totalAmount.amount) {
      throw new Error("Pending amount cannot be greater than total amount");
    }
    this._pendingAmount = pendingAmount;
    this._status = status;
    this.recalculateStatus();
  }

  get id(): PayableId { return this._id; }
  get organizationId(): OrganizationId { return this._organizationId; }
  get sourceDocumentId(): string { return this._sourceDocumentId; }
  get sourceDocumentType(): 'INVOICE' { return this._sourceDocumentType; }
  get totalAmount(): Money { return this._totalAmount; }
  get pendingAmount(): Money { return this._pendingAmount; }
  get dueDate(): Date { return this._dueDate; }
  get status(): PaymentStatus { return this._status; }

  get isOverdue(): boolean {
    return this._status !== PaymentStatus.PAGADO_TOTAL && this._dueDate < new Date();
  }

  public registerPayment(amount: Money): void {
    if (amount.amount <= 0) throw new Error("Payment amount must be positive");
    if (amount.amount > this._pendingAmount.amount) {
      throw new Error(`Cannot pay ${amount.amount}, pending amount is only ${this._pendingAmount.amount}`);
    }

    this._pendingAmount = new Money(this._pendingAmount.amount - amount.amount, this._totalAmount.currency);
    this.recalculateStatus();
  }

  private recalculateStatus(): void {
    if (this._pendingAmount.amount === 0) {
      this._status = PaymentStatus.PAGADO_TOTAL;
    } else if (this._pendingAmount.amount < this._totalAmount.amount) {
      this._status = PaymentStatus.PAGADO_PARCIAL;
    } else {
      this._status = PaymentStatus.PENDIENTE;
    }
  }
}
