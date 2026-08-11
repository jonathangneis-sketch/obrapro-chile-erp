import { Money } from "../value-objects/Money";
import { ProjectId, BudgetItemId, CostCenterId, OrganizationId } from "../value-objects/Ids";
import { CostCategory } from "../enums/TransactionType";

/**
 * Permite distribuir una línea de documento (ej: InvoiceLine) 
 * en múltiples Obras, Partidas y Centros de Costo.
 */
export class FinancialAllocation {
  constructor(
    private readonly _id: string,
    private readonly _organizationId: OrganizationId,
    private readonly _amount: Money, // Monto neto o total asignado (depende del contexto, usualmente neto para costos)
    private readonly _category: CostCategory,
    
    // Dimensiones de asignación
    private readonly _projectId: ProjectId,
    private readonly _costCenterId?: CostCenterId,
    private readonly _budgetItemId?: BudgetItemId,
    private readonly _resourceId?: string,
    
    private readonly _description?: string
  ) {}

  get id(): string { return this._id; }
  get organizationId(): OrganizationId { return this._organizationId; }
  get amount(): Money { return this._amount; }
  get category(): CostCategory { return this._category; }
  get projectId(): ProjectId { return this._projectId; }
  get costCenterId(): CostCenterId | undefined { return this._costCenterId; }
  get budgetItemId(): BudgetItemId | undefined { return this._budgetItemId; }
  get resourceId(): string | undefined { return this._resourceId; }
  get description(): string | undefined { return this._description; }
}
