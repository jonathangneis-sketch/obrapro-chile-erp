import { BankAccountId, OrganizationId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";
import { BankTransactionType } from "../enums/TransactionType";

export class BankAccount {
  constructor(
    public readonly id: BankAccountId,
    public readonly organizationId: OrganizationId,
    public readonly bankName: string,
    public readonly accountNumber: string,
    public readonly accountType: 'CORRIENTE' | 'VISTA' | 'AHORRO',
    public readonly currentBalance: Money
  ) {}
}

export class BankTransaction {
  constructor(
    public readonly id: string,
    public readonly bankAccountId: BankAccountId,
    public readonly date: Date,
    public readonly description: string,
    public readonly amount: Money,
    public readonly type: BankTransactionType,
    public readonly isReconciled: boolean
  ) {}
}
