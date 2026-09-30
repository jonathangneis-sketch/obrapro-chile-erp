/**
 * Observaciones de Terreno / Punchlist
 *
 * Colección: proyectos/{id}/observaciones_terreno/{autoId}
 * Nivel: Proyecto
 *
 * Cada observación representa una no conformidad, trabajo pendiente o defecto
 * detectado en terreno. Incluye foto opcional (Firebase Storage), ubicación
 * dentro de la obra y flujo de resolución.
 */

export type EstadoObservacion = "abierta" | "en_proceso" | "resuelta" | "cerrada";
export type PrioridadObservacion = "baja" | "media" | "alta" | "critica";

export interface ObservacionTerreno {
  id: string;
  proyectoId: string;
  organizationId: string;

  /** Descripción de la no conformidad o trabajo pendiente */
  descripcion: string;

  /** Ubicación dentro de la obra (ej: "Piso 1", "Techumbre") */
  ubicacion: string;

  /** URL de la foto en Firebase Storage (null si no se adjuntó) */
  fotoUrl?: string;

  /** Estado del flujo de resolución */
  estado: EstadoObservacion;

  /** Nivel de urgencia */
  prioridad: PrioridadObservacion;

  /** UID del responsable asignado para resolver */
  asignadoA?: string;

  /** UID del creador */
  creadoPor: string;

  /** ISO-8601 */
  creadoEn: string;

  /** UID de quien resolvió */
  resueltoPor?: string;

  /** ISO-8601 */
  resueltoEn?: string;

  /** Firestore server timestamp */
  _ts?: unknown;
}
