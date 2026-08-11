import { Money } from "../value-objects/Money";
import { OrganizationId } from "../value-objects/Ids";

export type TransactionDirection = 'INFLOW' | 'OUTFLOW';
export type TransactionStatus = 'PENDING' | 'CLEARED' | 'RECONCILED' | 'VOIDED';

/**
 * Representa cualquier movimiento financiero real.
 * No es simplemente una transacción bancaria, sino la materialización
 * del pago o cobro a través de cualquier medio.
 */
export abstract class FinancialTransaction {
  protected constructor(
    protected readonly _id: string,
    protected readonly _organizationId: OrganizationId,
    protected readonly _date: Date,
    protected readonly _amount: Money, // Siempre positivo
    protected readonly _direction: TransactionDirection,
    protected readonly _reference: string,
    protected _status: TransactionStatus = 'CLEARED',
    protected readonly _accountingPeriodId?: string
  ) {
    if (this._amount.amount <= 0) {
      throw new Error("Financial Transaction amount must be positive. Use direction to indicate inflow/outflow.");
    }
  }

  get id(): string { return this._id; }
  get organizationId(): OrganizationId { return this._organizationId; }
  get date(): Date { return this._date; }
  get amount(): Money { return this._amount; }
  get direction(): TransactionDirection { return this._direction; }
  get reference(): string { return this._reference; }
  get status(): TransactionStatus { return this._status; }
  get accountingPeriodId(): string | undefined { return this._accountingPeriodId; }

  public voidTransaction(): void {
    if (this._status === 'RECONCILED') {
      throw new Error("Cannot void a reconciled transaction");
    }
    this._status = 'VOIDED';
  }

  public reconcile(): void {
    if (this._status !== 'CLEARED') {
      throw new Error(`Cannot reconcile transaction in status ${this._status}`);
    }
    this._status = 'RECONCILED';
  }

  abstract get type(): string;
}

export class BankTransaction extends FinancialTransaction {
  constructor(
    id: string,
    organizationId: OrganizationId,
    date: Date,
    amount: Money,
    direction: TransactionDirection,
    reference: string,
    public readonly bankAccountId: string,
    status: TransactionStatus = 'CLEARED',
    accountingPeriodId?: string
  ) {
    super(id, organizationId, date, amount, direction, reference, status, accountingPeriodId);
  }

  get type(): string { return 'BANK_TRANSACTION'; }
}

export class CashTransaction extends FinancialTransaction {
  constructor(
    id: string,
    organizationId: OrganizationId,
    date: Date,
    amount: Money,
    direction: TransactionDirection,
    reference: string,
    public readonly pettyCashBoxId: string,
    public readonly custodianId: string,
    status: TransactionStatus = 'CLEARED',
    accountingPeriodId?: string
  ) {
    super(id, organizationId, date, amount, direction, reference, status, accountingPeriodId);
  }

  get type(): string { return 'CASH_TRANSACTION'; }
}

export class CreditCardTransaction extends FinancialTransaction {
  constructor(
    id: string,
    organizationId: OrganizationId,
    date: Date,
    amount: Money,
    direction: TransactionDirection,
    reference: string,
    public readonly creditCardId: string,
    status: TransactionStatus = 'CLEARED',
    accountingPeriodId?: string
  ) {
    super(id, organizationId, date, amount, direction, reference, status, accountingPeriodId);
  }

  get type(): string { return 'CREDIT_CARD_TRANSACTION'; }
}

export class TransferTransaction extends FinancialTransaction {
  constructor(
    id: string,
    organizationId: OrganizationId,
    date: Date,
    amount: Money,
    direction: TransactionDirection,
    reference: string,
    public readonly sourceAccountId: string,
    public readonly destinationAccountId: string,
    status: TransactionStatus = 'CLEARED',
    accountingPeriodId?: string
  ) {
    super(id, organizationId, date, amount, direction, reference, status, accountingPeriodId);
  }

  get type(): string { return 'TRANSFER_TRANSACTION'; }
}

export class OtherFinancialMovement extends FinancialTransaction {
  constructor(
    id: string,
    organizationId: OrganizationId,
    date: Date,
    amount: Money,
    direction: TransactionDirection,
    reference: string,
    public readonly description: string,
    status: TransactionStatus = 'CLEARED',
    accountingPeriodId?: string
  ) {
    super(id, organizationId, date, amount, direction, reference, status, accountingPeriodId);
  }

  get type(): string { return 'OTHER_MOVEMENT'; }
}
