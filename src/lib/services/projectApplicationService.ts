import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";

/**
 * Project Application Service
 *
 * Responsabilidades:
 * - Orquestar las lecturas hacia ProjectRepository.
 * - Eliminar la necesidad de que la capa de UI instancie el Repositorio
 *   directamente (`new ProjectRepository()`), en línea con el mismo patrón
 *   ya aplicado en RRHHDocumentosApplicationService y FinanzasApplicationService.
 *
 * `create` sigue deshabilitado (ver ProjectRepository.create): la creación de
 * proyectos pasa por POST /api/projects, que aplica el límite de plan
 * server-side. No se expone aquí a propósito.
 */
export class ProjectApplicationService {
  private repo = new ProjectRepository();

  /** Lista los proyectos de una organización (vía canónica). */
  async listByOrganization(organizationId: string): Promise<ProjectRecord[]> {
    return await this.repo.listByOrganization(organizationId);
  }

  /** @deprecated Puente legado para documentos sin backfill. Usar listByOrganization. */
  async listByUserId(
    userId: string,
    organizationId?: string,
  ): Promise<ProjectRecord[]> {
    return await this.repo.listByUserId(userId, organizationId);
  }

  async searchByUserId(
    userId: string,
    maxResults = 20,
    organizationId?: string,
  ): Promise<ProjectRecord[]> {
    return await this.repo.searchByUserId(userId, maxResults, organizationId);
  }

  async getById(id: string): Promise<ProjectRecord | null> {
    return await this.repo.getById(id);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}

export const projectApplicationService = new ProjectApplicationService();
