import { CostCenterId, ProjectId, OrganizationId } from "../value-objects/Ids";

export class CostCenter {
  constructor(
    public readonly id: CostCenterId,
    public readonly organizationId: OrganizationId,
    public readonly projectId: ProjectId | null,
    public readonly name: string,
    public readonly code: string,
    public readonly type: 'ADMINISTRATION' | 'PROJECT' | 'MACHINERY'
  ) {}
}
