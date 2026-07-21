import { Resource, ResourceSnapshot } from "@/types/apu";
import { ResourceRepository } from "../repositories/ResourceRepository";
import { APURepository } from "../repositories/APURepository";

export class ResourceService {
  private repo: ResourceRepository;
  private apuRepo: APURepository;

  constructor() {
    this.repo = new ResourceRepository();
    this.apuRepo = new APURepository();
  }

  /**
   * Genera un snapshot inmutable para embeber en un APU al momento de ser utilizado
   */
  public generateSnapshot(resource: Resource): ResourceSnapshot {
    return {
      recursoId: resource.id,
      codigo: resource.codigo,
      descripcion: resource.descripcion,
      categoria: resource.categoria,
      unidad: resource.unidad,
      codigoClasificacion: resource.codigoClasificacion,
      precioSnapshot: resource.precioBase,
    };
  }

  async getResource(
    organizationId: string,
    id: string,
  ): Promise<Resource | null> {
    return await this.repo.getById(organizationId, id);
  }

  async listActiveResources(organizationId: string): Promise<Resource[]> {
    return await this.repo.listActiveByOrganization(organizationId);
  }

  async listInactiveResources(organizationId: string): Promise<Resource[]> {
    return await this.repo.listInactiveByOrganization(organizationId);
  }

  async createResource(
    resource: Omit<Resource, "codigo" | "activo">,
  ): Promise<Resource> {
    const codigo = await this.repo.getNextCode(
      resource.organizationId,
      resource.categoria,
    );
    const newResource: Resource = {
      ...resource,
      codigo,
      activo: true,
    };
    await this.repo.create(newResource);
    return newResource;
  }

  /**
   * Actualiza un recurso protegiendo campos estructurales si ya está en uso.
   */
  async updateResource(
    organizationId: string,
    id: string,
    updates: Partial<Resource>,
  ): Promise<void> {
    const isUsed = await this.apuRepo.isResourceUsed(id);

    if (isUsed) {
      // Si está en uso, no se puede cambiar nombre, unidad, ni categoría.
      if (updates.descripcion || updates.unidad || updates.categoria) {
        throw new Error(
          "RECURSO_EN_USO: No se pueden modificar campos estructurales de un recurso que ya forma parte de un APU. Debes crear un recurso nuevo.",
        );
      }
    }

    await this.repo.update(organizationId, id, updates);
  }

  /**
   * Realiza un Soft Delete
   */
  async deactivateResource(organizationId: string, id: string): Promise<void> {
    await this.repo.update(organizationId, id, { activo: false });
  }

  /**
   * Reactiva un recurso
   */
  async activateResource(organizationId: string, id: string): Promise<void> {
    await this.repo.update(organizationId, id, { activo: true });
  }
}
