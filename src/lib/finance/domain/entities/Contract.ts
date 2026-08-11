import { ContractId, ProjectId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";
import { Percentage } from "../value-objects/Percentage";

export class Contract {
  constructor(
    public readonly id: ContractId,
    public readonly projectId: ProjectId,
    public readonly totalValue: Money,
    public readonly retentionGuarantee: Percentage,
    public readonly advancePayment: Money
  ) {}
}
