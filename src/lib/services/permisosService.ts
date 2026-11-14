/**
 * OBRAPRO CHILE — Servicio de Permisos DOM
 *
 * Wrapper de dominio sobre estadoHerramientaService para el Expediente DOM.
 * Aplica validaciones de negocio, cómputo de plazos (Ley 21.718) y
 * transiciones de estado — la UI nunca toca Firestore directamente.
 *
 * Patrón idéntico a configuracionEconomicaService.ts (domain/economia).
 * Persistencia: proyectos/{id}/herramientas/expediente-dom + historial + audit_log.
 */

import { estadoHerramientaService } from "./estadoHerramientaService";
import type {
  ExpedienteDOM,
  EstadoTramiteDOM,
} from "@/lib/domain/permisos/tipos";
import { PermisosError } from "@/lib/domain/permisos/tipos";
import {
  defaultExpedienteDOM,
  documentosDefaultParaTipo,
} from "@/lib/domain/permisos/defaults";
import {
  calcularFechaVencimiento,
  esFechaISOValida,
  calcularAlertaVencimiento,
  transicionarEstado,
  calcularCompletitudExpediente,
  expedienteListo,
  tieneObservacionesAbiertas,
} from "@/lib/domain/permisos/plazos";
import type { AlertaVencimientoDOM } from "@/lib/domain/permisos/tipos";
import {
  ESTADOS_TERMINALES_DOM,
  type TipoPermisoDOM,
} from "@/lib/kernel/normativa/ley-21718";

const HERRAMIENTA = "expediente-dom" as const;

export const permisosService = {
  // ---------------------------------------------------------------------------
  // CARGAR
  // ---------------------------------------------------------------------------

  /**
   * Carga el expediente DOM de un proyecto.
   * Si no existe, devuelve null (la UI ofrece el formulario de creación).
   */
  async cargar(proyectoId: string): Promise<ExpedienteDOM | null> {
    const { estado } = await estadoHerramientaService.cargar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
    );
    return estado?.data ?? null;
  },

  // ---------------------------------------------------------------------------
  // CREAR
  // ---------------------------------------------------------------------------

  /**
   * Crea un nuevo expediente DOM para el proyecto.
   * Falla si ya existe uno (un proyecto = un expediente activo).
   */
  async crear(
    proyectoId: string,
    organizationId: string,
    tipoPermiso: TipoPermisoDOM,
    municipalidad: string,
    creadoPor: string,
  ): Promise<ExpedienteDOM> {
    if (!municipalidad.trim()) {
      throw new PermisosError(
        "MUNICIPALIDAD_REQUERIDA",
        "municipalidad",
        "La municipalidad es requerida para crear el expediente.",
      );
    }

    const expediente = defaultExpedienteDOM(
      proyectoId,
      organizationId,
      tipoPermiso,
      creadoPor,
    );
    expediente.municipalidad = municipalidad;

    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      expediente,
      "Expediente DOM creado",
    );
    return expediente;
  },

  // ---------------------------------------------------------------------------
  // ACTUALIZAR ESTADO (TRANSICIÓN)
  // ---------------------------------------------------------------------------

  /**
   * Transiciona el expediente a un nuevo estado DOM.
   * Aplica la máquina de estados de la Ley 21.718.
   * Si el nuevo estado es INGRESADO, calcula automáticamente la fecha de vencimiento.
   */
  async transicionarEstado(
    proyectoId: string,
    nuevoEstado: EstadoTramiteDOM,
    razon: string,
    fechaIngreso?: string,
  ): Promise<ExpedienteDOM> {
    if (!razon.trim()) {
      throw new PermisosError(
        "RAZON_REQUERIDA",
        "razon",
        "Se requiere una razón para el cambio de estado.",
      );
    }

    const expediente = await this.cargar(proyectoId);
    if (!expediente) {
      throw new PermisosError(
        "FECHA_REQUERIDA",
        "expediente",
        "No existe expediente DOM para este proyecto.",
      );
    }

    // Valida la transición (lanza PermisosError si inválida)
    transicionarEstado(expediente.estado, nuevoEstado);

    const actualizado: ExpedienteDOM = {
      ...expediente,
      estado: nuevoEstado,
      razon,
      actualizadoEn: new Date().toISOString(),
    };

    // Al ingresar a DOM, calcular automáticamente la fecha de vencimiento
    if (nuevoEstado === "INGRESADO") {
      if (!esFechaISOValida(fechaIngreso)) {
        throw new PermisosError(
          "FECHA_REQUERIDA",
          "fechaIngreso",
          "Se requiere una fecha de ingreso válida para calcular el plazo legal.",
        );
      }
      actualizado.fechaIngreso = fechaIngreso;
      actualizado.fechaVencimientoLegal = calcularFechaVencimiento(
        fechaIngreso,
        expediente.tipoPermiso,
      );
    }

    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      actualizado,
      razon,
    );
    return actualizado;
  },

  // ---------------------------------------------------------------------------
  // ACTUALIZAR DOCUMENTO
  // ---------------------------------------------------------------------------

  /**
   * Actualiza el estado de un documento específico del expediente.
   */
  async actualizarDocumento(
    proyectoId: string,
    documentoId: string,
    updates: Partial<
      Pick<
        ExpedienteDOM["documentos"][0],
        "estado" | "urlDescarga" | "observacion"
      >
    >,
    razon: string,
  ): Promise<ExpedienteDOM> {
    const expediente = await this.cargar(proyectoId);
    if (!expediente) {
      throw new PermisosError(
        "FECHA_REQUERIDA",
        "expediente",
        "No existe expediente para este proyecto.",
      );
    }

    const documentos = expediente.documentos.map((d) =>
      d.id === documentoId
        ? { ...d, ...updates, actualizadoEn: new Date().toISOString() }
        : d,
    );

    const actualizado: ExpedienteDOM = {
      ...expediente,
      documentos,
      razon,
      actualizadoEn: new Date().toISOString(),
    };

    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      actualizado,
      razon,
    );
    return actualizado;
  },

  // ---------------------------------------------------------------------------
  // AGREGAR OBSERVACIÓN DOM
  // ---------------------------------------------------------------------------

  async agregarObservacion(
    proyectoId: string,
    descripcion: string,
    documentosAfectados: string[],
    normaCitada?: string,
  ): Promise<ExpedienteDOM> {
    const expediente = await this.cargar(proyectoId);
    if (!expediente) {
      throw new PermisosError(
        "FECHA_REQUERIDA",
        "expediente",
        "No existe expediente.",
      );
    }

    // Sobre un expediente aprobado, rechazado o desistido (terminales) no se
    // registran observaciones: la transición lanza en vez de reabrirlo en silencio.
    if (ESTADOS_TERMINALES_DOM.has(expediente.estado)) {
      transicionarEstado(expediente.estado, "OBSERVADO");
    }

    const nuevaObs = {
      numero: expediente.observaciones.length + 1,
      descripcion,
      documentosAfectados,
      normaCitada,
      emitidaEn: new Date().toISOString(),
      respondidaEn: null,
      cerrada: false,
    };

    const actualizado: ExpedienteDOM = {
      ...expediente,
      observaciones: [...expediente.observaciones, nuevaObs],
      estado: "OBSERVADO",
      razon: `Observación DOM #${nuevaObs.numero} registrada`,
      actualizadoEn: new Date().toISOString(),
    };

    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      actualizado,
      actualizado.razon,
    );
    return actualizado;
  },

  // ---------------------------------------------------------------------------
  // QUERIES (sin efectos secundarios)
  // ---------------------------------------------------------------------------

  /** Calcula la alerta de vencimiento del expediente. */
  alertaVencimiento(expediente: ExpedienteDOM): AlertaVencimientoDOM {
    return calcularAlertaVencimiento(expediente);
  },

  /** Porcentaje de completitud del expediente (0–100). */
  completitud(expediente: ExpedienteDOM): number {
    return calcularCompletitudExpediente(expediente.documentos);
  },

  /** ¿Está listo para ingresar a DOM? */
  listoParaIngresar(expediente: ExpedienteDOM): boolean {
    return expedienteListo(expediente.documentos);
  },

  /** ¿Hay observaciones DOM sin responder? */
  tieneObservacionesAbiertas(expediente: ExpedienteDOM): boolean {
    return tieneObservacionesAbiertas(expediente.observaciones);
  },
};
