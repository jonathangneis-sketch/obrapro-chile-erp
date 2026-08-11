import { FinancialProject } from "../entities/FinancialProject";
import { ProjectId } from "../value-objects/Ids";

export interface ProjectRepository {
  findById(id: ProjectId): Promise<FinancialProject | null>;
  save(project: FinancialProject): Promise<void>;
}
