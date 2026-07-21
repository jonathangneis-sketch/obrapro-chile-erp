/**
 * OBRAPRO CHILE — DOMINIO PERMISOS · Defaults
 *
 * Valores por defecto para un expediente DOM vacío.
 * Patrón idéntico a domain/economia/defaults.ts.
 */

import type { ExpedienteDOM, DocumentoExpediente } from "./tipos";
import {
  DOCUMENTOS_REQUERIDOS,
  type TipoPermisoDOM,
} from "@/lib/kernel/normativa/ley-21718";

// ---------------------------------------------------------------------------
// HELPER: documentos default por tipo de permiso
// ---------------------------------------------------------------------------

/**
 * Genera la lista inicial de documentos para un tipo de permiso dado,
 * con todos en estado PENDIENTE. Usa los requeridos de la Ley 21.718.
 */
export function documentosDefaultParaTipo(
  tipo: TipoPermisoDOM,
): DocumentoExpediente[] {
  const ahora = new Date().toISOString();
  return DOCUMENTOS_REQUERIDOS[tipo].map((nombre, idx) => ({
    id: `doc-${idx + 1}`,
    nombre,
    estado: "PENDIENTE" as const,
    generadoPorHerramienta: null,
    actualizadoEn: ahora,
  }));
}

// ---------------------------------------------------------------------------
// DEFAULT EXPEDIENTE DOM
// ---------------------------------------------------------------------------

export function defaultExpedienteDOM(
  proyectoId: string,
  organizationId: string,
  tipo: TipoPermisoDOM = "PERMISO_EDIFICACION",
  creadoPor: string = "sistema",
): ExpedienteDOM {
  const ahora = new Date().toISOString();
  return {
    proyectoId,
    organizationId,
    tipoPermiso: tipo,
    estado: "EN_PREPARACION",
    numeroExpediente: null,
    municipalidad: "",
    fechaIngreso: null,
    fechaVencimientoLegal: null,
    fechaResolucion: null,
    documentos: documentosDefaultParaTipo(tipo),
    observaciones: [],
    version: 1,
    creadoEn: ahora,
    creadoPor,
    actualizadoEn: ahora,
    actualizadoPor: creadoPor,
    razon: "Expediente DOM creado",
  };
}
