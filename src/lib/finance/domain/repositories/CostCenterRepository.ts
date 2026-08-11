import { CostCenter } from "../entities/CostCenter";
import { CostCenterId, OrganizationId, ProjectId } from "../value-objects/Ids";

export interface CostCenterRepository {
  findById(id: CostCenterId): Promise<CostCenter | null>;
  findByOrganization(organizationId: OrganizationId): Promise<CostCenter[]>;
  findByProject(projectId: ProjectId): Promise<CostCenter[]>;
  save(costCenter: CostCenter): Promise<void>;
}
