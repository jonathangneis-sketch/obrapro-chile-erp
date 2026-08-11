export type OrganizationId = string;
export type ProjectId = string;
export type ContractId = string;
export type CostCenterId = string;
export type SubcontractId = string;
export type ProviderId = string;
export type InvoiceId = string;
export type PurchaseOrderId = string;
export type PaymentCertificateId = string;
export type BudgetItemId = string;
export type PayableId = string;
export type ReceivableId = string;
export type BankAccountId = string;
export type UserId = string;

// RUT Chileno
export class RUT {
  constructor(public readonly value: string) {
    // En un caso real: verificar módulo 11
    if (!/^\d{7,8}-[0-9Kk]$/.test(value)) {
      throw new Error(`Invalid RUT format: ${value}`);
    }
  }
}
