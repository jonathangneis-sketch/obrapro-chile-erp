import { ContractRepository } from "../../domain/repositories/ContractRepository";
import { Contract } from "../../domain/entities/Contract";
import { ContractId, ProjectId } from "../../domain/value-objects/Ids";

export class InMemoryContractRepository implements ContractRepository {
  private items: Map<string, Contract> = new Map();

  async findById(id: ContractId): Promise<Contract | null> {
    return this.items.get(id) || null;
  }

  async findByProject(projectId: ProjectId): Promise<Contract | null> {
    return Array.from(this.items.values()).find(c => c.projectId === projectId) || null;
  }

  async save(contract: Contract): Promise<void> {
    this.items.set(contract.id, contract);
  }
}
