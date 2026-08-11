import { ProjectId, BudgetItemId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";

export class BudgetItem {
  constructor(
    public readonly id: BudgetItemId,
    public readonly code: string, // Ej: "01.01.01"
    public readonly description: string,
    public readonly projectedCost: Money
  ) {}
}

export class Budget {
  constructor(
    public readonly projectId: ProjectId,
    public readonly items: BudgetItem[]
  ) {}

  get totalProjectedCost(): Money {
    if (this.items.length === 0) return new Money(0, 'CLP');
    const currency = this.items[0].projectedCost.currency;
    return this.items.reduce((total, item) => total.add(item.projectedCost), new Money(0, currency));
  }
}
