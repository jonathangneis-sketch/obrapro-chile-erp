import { CostCenterRepository } from "../../domain/repositories/CostCenterRepository";
import { CostCenter } from "../../domain/entities/CostCenter";
import { CostCenterId, OrganizationId, ProjectId } from "../../domain/value-objects/Ids";

export class InMemoryCostCenterRepository implements CostCenterRepository {
  private items: Map<string, CostCenter> = new Map();

  async findById(id: CostCenterId): Promise<CostCenter | null> {
    return this.items.get(id) || null;
  }

  async findByOrganization(organizationId: OrganizationId): Promise<CostCenter[]> {
    return Array.from(this.items.values()).filter(c => c.organizationId === organizationId);
  }

  async findByProject(projectId: ProjectId): Promise<CostCenter[]> {
    return Array.from(this.items.values()).filter(c => c.projectId === projectId);
  }

  async save(costCenter: CostCenter): Promise<void> {
    this.items.set(costCenter.id, costCenter);
  }
}
