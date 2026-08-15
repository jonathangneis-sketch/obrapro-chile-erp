import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import { HRRepository } from "@/lib/repositories/HRRepository";
import type { Trabajador } from "@/types/rrhh";
import type { AsistenciaDiaria } from "@/lib/domain/hr/remuneracionesTypes";
import type { User } from "firebase/auth";

/**
 * RRHH Application Service
 * 
 * Responsabilidades:
 * - Orquestar las lecturas y escrituras de RRHH
 * - Encapsular las reglas de negocio y validaciones
 * - Ocultar los múltiples repositorios (HRRepository, RRHHRepo) a la capa de UI
 */
export class RRHHApplicationService {
  private rrhhRepo = new RRHHRepository();
  private hrRepo = new HRRepository();

  /**
   * Carga la nómina de trabajadores activos y su asistencia (si existe) para una fecha específica.
   */
  async getNominaConAsistencia(organizationId: string, proyectoId: string, fecha: string): Promise<{ activos: Trabajador[], existentes: (AsistenciaDiaria | null)[] }> {
    const lista = await this.rrhhRepo.listTrabajadores(organizationId, proyectoId);
    const activos = lista.filter((t) => t.estado !== "finiquitado");

    const existentes = await Promise.all(
      activos.map((t) => this.hrRepo.getAsistencia(t.id, fecha))
    );

    return { activos, existentes };
  }

  /**
   * Guarda la asistencia del día aplicando reglas de negocio y delegando al repositorio canónico.
   */
  async guardarAsistenciaDelDia(proyectoId: string, registros: any[], user: User): Promise<AsistenciaDiaria[]> {
    // Regla de Negocio: Trabajadores 'Presentes' deben tener partidaId asignado
    const faltanPartidas = registros.filter(
      (r) => r.estado === "presente" && !r.partidaId,
    );
    if (faltanPartidas.length > 0) {
      throw new Error(
        "Trabajadores 'Presentes' deben tener un Centro de Costo / Partida asignada.",
      );
    }

    return await this.hrRepo.registrarAsistenciaDiaMasivo(proyectoId, registros, user);
  }
}

export const rrhhApplicationService = new RRHHApplicationService();
