import { OrganizationId, UserId } from "../../finance/domain/value-objects/Ids";

export type AuditAction = 
  | 'CREATE' 
  | 'UPDATE' 
  | 'DELETE' 
  | 'APPROVE' 
  | 'REJECT' 
  | 'RECONCILE' 
  | 'SYSTEM_AUTO_UPDATE';

export interface AuditLogEntry {
  readonly id: string;
  readonly organizationId: OrganizationId;
  readonly timestamp: Date;
  readonly actorId: UserId | 'SYSTEM'; // 'SYSTEM' para acciones disparadas por el EventBus
  readonly action: AuditAction;
  readonly entityId: string;
  readonly entityType: 'INVOICE' | 'PURCHASE_ORDER' | 'BUDGET' | 'ACTUAL_COST' | 'PAYABLE' | 'CASHFLOW';
  readonly changes?: {
    field: string;
    oldValue: unknown;
    newValue: unknown;
  }[];
  readonly reason?: string;
  readonly correlationId?: string; // Para agrupar logs desencadenados por el mismo evento
}
