import { ProjectRepository } from "../../domain/repositories/ProjectRepository";
import { FinancialProject } from "../../domain/entities/FinancialProject";
import { ProjectId } from "../../domain/value-objects/Ids";

export class InMemoryProjectRepository implements ProjectRepository {
  private items: Map<string, FinancialProject> = new Map();

  async findById(id: ProjectId): Promise<FinancialProject | null> {
    return this.items.get(id) || null;
  }

  async save(project: FinancialProject): Promise<void> {
    this.items.set(project.id, project);
  }
}
