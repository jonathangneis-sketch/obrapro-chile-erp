import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import type { Trabajador, DocumentosTrabajador } from "@/types/rrhh";
import { verificarRutTrabajador } from "@/lib/services/verificarRutClient";
import { limpiarRut } from "@/lib/rut";

/** RUT de fichas desvinculadas ya advertidas: guardar de nuevo confirma la recontratación. */
const recontratacionesAdvertidas = new Set<string>();
import type { DocumentoEmpresa, TipoDocumentoEmpresa } from "@/types/documentosEmpresa";

/**
 * RRHH Documentos Application Service
 *
 * Responsabilidades:
 * - Orquestar las lecturas y escrituras hacia RRHHDocumentosRepository
 * - Encapsular las reglas de negocio de creación de trabajadores y documentos.
 * - Eliminar la necesidad de que la capa de UI importe directamente el Repositorio.
 */
export class RRHHDocumentosApplicationService {
  /** --- Trabajadores --- */
  
  async listTrabajadoresActivos(orgId: string): Promise<Trabajador[]> {
    return await RRHHDocumentosRepository.listTrabajadoresActivos(orgId);
  }

  async listTrabajadores(orgId: string): Promise<Trabajador[]> {
    return await RRHHDocumentosRepository.listTrabajadores(orgId);
  }

  async listTrabajadoresPorProyecto(orgId: string, projectId: string): Promise<Trabajador[]> {
    return await RRHHDocumentosRepository.listTrabajadoresPorProyecto(orgId, projectId);
  }

  async crearTrabajador(orgId: string, data: Omit<Trabajador, "id" | "organizationId">): Promise<string> {
    if (!data.rut || data.rut.trim() === "") {
      throw new Error("El trabajador debe tener un RUT válido.");
    }
    const previo = await verificarRutTrabajador(data.rut);
    const quien = previo.nombre || "Ese RUT";
    const clave = `${orgId}:${limpiarRut(data.rut)}`;
    if (previo.estado === "vigente") {
      throw new Error(`Ya existe un trabajador con ese RUT: ${quien}. Abre su ficha para editarlo.`);
    }
    if (previo.estado === "desvinculado" && !recontratacionesAdvertidas.has(clave)) {
      recontratacionesAdvertidas.add(clave);
      throw new Error(
        `${quien} ya tiene una ficha desvinculada con ese RUT. Si vuelve a la empresa, guarda otra vez para crear una ficha nueva.`,
      );
    }
    const id = await RRHHDocumentosRepository.crearTrabajador(orgId, data);
    recontratacionesAdvertidas.delete(clave);
    return id;
  }

  async actualizarTrabajador(id: string, data: Partial<Trabajador>): Promise<void> {
    await RRHHDocumentosRepository.actualizarTrabajador(id, data);
  }

  async marcarTrabajadorInactivo(trabajadorId: string): Promise<void> {
    await RRHHDocumentosRepository.marcarTrabajadorInactivo(trabajadorId);
  }

  /** --- Documentos Legales --- */

  /**
   * Documentos legales adjuntos de un trabajador (contrato, finiquito, ODI, EPP).
   * Devuelve `{}` si el trabajador aún no tiene ninguno cargado — nunca `null`,
   * para que la UI pueda iterar sin comprobaciones extra.
   */
  async getDocumentosByTrabajador(
    workerId: string,
  ): Promise<DocumentosTrabajador> {
    return await RRHHDocumentosRepository.getDocumentosByTrabajador(workerId);
  }

  async saveContractPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await RRHHDocumentosRepository.saveContractPDF(workerId, pdfUrl, hash);
  }

  async saveFiniquitoPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await RRHHDocumentosRepository.saveFiniquitoPDF(workerId, pdfUrl, hash);
  }

  /** --- Vacaciones --- */

  async listVacaciones<T>(orgId: string): Promise<T[]> {
    return await RRHHDocumentosRepository.listVacaciones<T>(orgId);
  }

  async crearSolicitudVacaciones<T extends object>(orgId: string, data: T): Promise<string> {
    return await RRHHDocumentosRepository.crearSolicitudVacaciones<T>(orgId, data);
  }

  async actualizarEstadoVacaciones(id: string, estado: "Aprobado" | "Rechazado"): Promise<void> {
    await RRHHDocumentosRepository.actualizarEstadoVacaciones(id, estado);
  }

  /** --- Contratos --- */

  async listContratos<T>(orgId: string): Promise<T[]> {
    return await RRHHDocumentosRepository.listContratos<T>(orgId);
  }

  async crearContrato<T extends object>(orgId: string, data: T): Promise<string> {
    return await RRHHDocumentosRepository.crearContrato<T>(orgId, data);
  }

  async aprobarContratoParaFirma(contratoId: string): Promise<void> {
    await RRHHDocumentosRepository.aprobarContratoParaFirma(contratoId);
  }

  /** --- Finiquitos --- */

  async listFiniquitos<T>(orgId: string): Promise<T[]> {
    return await RRHHDocumentosRepository.listFiniquitos<T>(orgId);
  }

  async crearFiniquito<T extends object>(orgId: string, trabajadorId: string, data: T): Promise<string> {
    // La regla de negocio de marcar inactivo ya está en el repositorio, pero a futuro se desacoplará aquí.
    return await RRHHDocumentosRepository.crearFiniquito<T>(orgId, trabajadorId, data);
  }

  /** --- SENCE --- */

  async listCursosSence<T>(orgId: string): Promise<T[]> {
    return await RRHHDocumentosRepository.listCursosSence<T>(orgId);
  }

  async actualizarCursoSence(cursoId: string, data: Record<string, unknown>): Promise<void> {
    await RRHHDocumentosRepository.actualizarCursoSence(cursoId, data);
  }

  async crearCursoSence<T extends object>(orgId: string, data: T): Promise<string> {
    return await RRHHDocumentosRepository.crearCursoSence<T>(orgId, data);
  }

  /** --- Previred y LRE --- */
  
  async savePreviredFile(orgId: string, periodo: string, fileUrl: string, hash: string): Promise<void> {
    await RRHHDocumentosRepository.savePreviredFile(orgId, periodo, fileUrl, hash);
  }

  async saveLREFile(orgId: string, periodo: string, fileUrl: string, hash: string): Promise<void> {
    await RRHHDocumentosRepository.saveLREFile(orgId, periodo, fileUrl, hash);
  }

  /** --- Tratos --- */
  
  async listTratos<T>(orgId: string): Promise<T[]> {
    return await RRHHDocumentosRepository.listTratos<T>(orgId);
  }

  async crearTrato<T extends object>(orgId: string, data: T): Promise<string> {
    return await RRHHDocumentosRepository.crearTrato<T>(orgId, data);
  }

  async actualizarTrato(
    tratoId: string,
    data: {
      avanceFisico?: number;
      estado?: string;
      cantidadEjecutada?: number;
      montoGanado?: number;
    },
  ): Promise<void> {
    await RRHHDocumentosRepository.actualizarTrato(tratoId, data);
  }

  /** --- Otros Documentos (ODI, EPP, Seguridad) --- */
  
  async saveODIPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await RRHHDocumentosRepository.saveODIPDF(workerId, pdfUrl, hash);
  }

  async saveEPPPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await RRHHDocumentosRepository.saveEPPPDF(workerId, pdfUrl, hash);
  }

  /** --- Documentos de Empresa (F30-1, RIOHS, póliza mutual) --- */

  async listDocumentosEmpresa(orgId: string): Promise<DocumentoEmpresa[]> {
    return await RRHHDocumentosRepository.listDocumentosEmpresa(orgId);
  }

  async guardarDocumentoEmpresa(
    orgId: string,
    tipo: TipoDocumentoEmpresa,
    data: { vencimiento?: string; documentoUrl: string; documentoNombre: string; subidoPor: string },
  ): Promise<void> {
    await RRHHDocumentosRepository.guardarDocumentoEmpresa(orgId, tipo, data);
  }
}

export const rrhhDocumentosApplicationService = new RRHHDocumentosApplicationService();
