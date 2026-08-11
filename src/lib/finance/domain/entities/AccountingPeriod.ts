export type AccountingPeriodStatus = 'OPEN' | 'CLOSING' | 'CLOSED' | 'LOCKED';

export class AccountingPeriod {
  constructor(
    private readonly _id: string, // Ej: "2026-08"
    private readonly _organizationId: string,
    private _status: AccountingPeriodStatus,
    private _openedAt: Date,
    private _closedAt: Date | null = null,
    private _closedBy: string | null = null
  ) {}

  get id(): string { return this._id; }
  get organizationId(): string { return this._organizationId; }
  get status(): AccountingPeriodStatus { return this._status; }
  get openedAt(): Date { return this._openedAt; }
  get closedAt(): Date | null { return this._closedAt; }
  get closedBy(): string | null { return this._closedBy; }

  public canModify(): boolean {
    return this._status === 'OPEN' || this._status === 'CLOSING';
  }

  public close(userId: string): void {
    if (this._status === 'CLOSED' || this._status === 'LOCKED') {
      throw new Error(`Cannot close period ${this._id} because it is already ${this._status}`);
    }
    this._status = 'CLOSED';
    this._closedAt = new Date();
    this._closedBy = userId;
  }

  public lock(userId: string): void {
    if (this._status === 'LOCKED') {
      throw new Error(`Period ${this._id} is already locked.`);
    }
    this._status = 'LOCKED';
    // Mantenemos audit de quién lo cerró originalmente si ya estaba cerrado, 
    // o registramos este usuario si lo bloqueó directo.
    if (!this._closedAt) {
      this._closedAt = new Date();
      this._closedBy = userId;
    }
  }

  public reopen(): void {
    if (this._status === 'LOCKED') {
      throw new Error(`Cannot reopen period ${this._id} because it is LOCKED (requires admin intervention).`);
    }
    this._status = 'OPEN';
    this._closedAt = null;
    this._closedBy = null;
  }
}
