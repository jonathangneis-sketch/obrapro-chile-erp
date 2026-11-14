/**
 * OBRAPRO CHILE — Servicio Expediente DOM
 *
 * Utiliza estadoHerramientaService para persistencia versionada (auditoría).
 * Gestiona creación, ingresos y control de plazos según Ley 21.718.
 */

import { estadoHerramientaService } from "./estadoHerramientaService";
import type {
  ExpedienteDOM,
  TipoPermisoDOM,
} from "@/lib/domain/permisos/tipos";
import { defaultExpedienteDOM } from "@/lib/domain/permisos/defaults";
import {
  calcularFechaVencimiento,
  esFechaISOValida,
} from "@/lib/domain/permisos/plazos";
import { PermisosError } from "@/lib/domain/permisos/tipos";

const HERRAMIENTA = "expediente-dom" as const;

export const expedienteService = {
  /**
   * Carga el expediente de un proyecto. Si no existe, retorna null.
   */
  async cargar(proyectoId: string): Promise<ExpedienteDOM | null> {
    const { estado } = await estadoHerramientaService.cargar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
    );
    return estado?.data ?? null;
  },

  /**
   * Inicializa un nuevo expediente para el proyecto.
   */
  async inicializar(
    proyectoId: string,
    organizationId: string,
    tipo: TipoPermisoDOM,
    creadoPor: string,
  ): Promise<ExpedienteDOM> {
    const existente = await this.cargar(proyectoId);
    if (existente) {
      throw new PermisosError(
        "TRANSICION_INVALIDA",
        "general",
        "El proyecto ya tiene un expediente inicializado.",
      );
    }

    const nuevo = defaultExpedienteDOM(
      proyectoId,
      organizationId,
      tipo,
      creadoPor,
    );
    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      nuevo,
      "Expediente inicializado",
    );
    return nuevo;
  },

  /**
   * Marca el expediente como ingresado en la DOM, calculando automáticamente
   * la fecha límite de respuesta legal.
   */
  async ingresarADOM(
    proyectoId: string,
    fechaIngreso: string,
    municipalidad: string,
    numeroExpediente: string | null,
    userId: string,
  ): Promise<ExpedienteDOM> {
    const expediente = await this.cargar(proyectoId);
    if (!expediente) throw new Error("Expediente no encontrado");

    if (
      expediente.estado === "INGRESADO" ||
      expediente.estado === "EN_REVISION" ||
      expediente.estado === "APROBADO"
    ) {
      throw new PermisosError(
        "TRANSICION_INVALIDA",
        "estado",
        "El expediente ya fue ingresado.",
      );
    }

    if (!municipalidad) {
      throw new PermisosError(
        "MUNICIPALIDAD_REQUERIDA",
        "municipalidad",
        "Debes especificar la municipalidad.",
      );
    }

    // Sin una fecha real el plazo legal salía «NaN-NaN-NaN» y se guardaba así.
    if (!esFechaISOValida(fechaIngreso)) {
      throw new PermisosError(
        "FECHA_REQUERIDA",
        "fechaIngreso",
        "Indica una fecha de ingreso válida (AAAA-MM-DD) para calcular el plazo legal.",
      );
    }

    // Misma regla que `permisosService` (única fuente de cómputo de plazos):
    // días corridos desde el ingreso, guardado como YYYY-MM-DD.
    const fechaVencimientoLegal = calcularFechaVencimiento(
      fechaIngreso,
      expediente.tipoPermiso,
    );

    const actualizado: ExpedienteDOM = {
      ...expediente,
      estado: "INGRESADO",
      fechaIngreso,
      municipalidad,
      numeroExpediente,
      fechaVencimientoLegal,
      actualizadoEn: new Date().toISOString(),
      actualizadoPor: userId,
      razon: "Ingreso a DOM registrado",
      version: expediente.version + 1,
    };

    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      actualizado,
      "Ingreso a DOM",
    );

    return actualizado;
  },

  /**
   * Actualiza el estado de los documentos del expediente
   */
  async actualizarDocumentos(
    proyectoId: string,
    documentosActualizados: ExpedienteDOM["documentos"],
    userId: string,
    razon: string,
  ): Promise<ExpedienteDOM> {
    const expediente = await this.cargar(proyectoId);
    if (!expediente) throw new Error("Expediente no encontrado");

    const actualizado: ExpedienteDOM = {
      ...expediente,
      documentos: documentosActualizados,
      actualizadoEn: new Date().toISOString(),
      actualizadoPor: userId,
      razon,
      version: expediente.version + 1,
    };

    await estadoHerramientaService.guardar<ExpedienteDOM>(
      proyectoId,
      HERRAMIENTA,
      actualizado,
      razon,
    );

    return actualizado;
  },
};
