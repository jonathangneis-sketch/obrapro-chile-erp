import { Money } from "../value-objects/Money";
import { BudgetItemId, ProjectId } from "../value-objects/Ids";

export class CommittedCost {
  constructor(
    public readonly id: string, // Generalmente será el ID de la OC o Subcontrato + allocationId
    public readonly projectId: ProjectId,
    public readonly budgetItemId: BudgetItemId | undefined,
    public readonly amount: Money
  ) {}
}

export class ActualCost {
  constructor(
    public readonly id: string, // ID de la Factura + allocationId
    public readonly projectId: ProjectId,
    public readonly budgetItemId: BudgetItemId | undefined,
    public readonly amount: Money
  ) {}
}
