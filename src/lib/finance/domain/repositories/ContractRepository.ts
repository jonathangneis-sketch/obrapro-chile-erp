import { Contract } from "../entities/Contract";
import { ContractId, ProjectId } from "../value-objects/Ids";

export interface ContractRepository {
  findById(id: ContractId): Promise<Contract | null>;
  findByProject(projectId: ProjectId): Promise<Contract | null>;
  save(contract: Contract): Promise<void>;
}
