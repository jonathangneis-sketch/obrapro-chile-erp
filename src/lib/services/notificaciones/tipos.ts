/**
 * ObraPro Chile — Notificaciones dentro de la aplicación (Parte 24, 20-nov-2026).
 *
 * Colección raíz `notificaciones/{id}` (ver DATA_MODEL.md). Se escribe y se lee
 * SOLO desde el servidor (Admin SDK, rutas `/api/notificaciones`): las reglas
 * de Firestore la cierran al cliente. Así la campana funciona sin depender de
 * que las reglas nuevas estén desplegadas, y la audiencia se decide en un solo
 * lugar.
 *
 * Una notificación se dirige a una AUDIENCIA, no a un usuario puntual: «los
 * roles RRHH y ADMIN de la organización X». Así no hace falta recorrer la
 * lista de miembros para avisar, y quien entra después con ese rol también lo
 * ve. El estado «leída» es por usuario (`leidaPor`).
 */
export type TipoNotificacion = "info" | "warning" | "success" | "error";

export type Audiencia =
  | { roles: readonly string[] }
  | { uids: readonly string[] };

export interface NuevaNotificacion {
  organizationId: string;
  /** Identificador estable del tipo de evento: "vencimientos_rrhh", … */
  evento: string;
  titulo: string;
  cuerpo: string;
  tipo?: TipoNotificacion;
  /** Ruta interna de la aplicación (empieza con «/»). */
  enlace?: string;
  audiencia: Audiencia;
  /**
   * Evita duplicados: la misma clave el mismo día crea UNA sola notificación.
   * Incluye lo que distingue el aviso (organización, entidad, fecha).
   */
  claveUnica: string;
}

/** Lo que la API le entrega a la campana. */
export interface NotificacionDto {
  id: string;
  evento: string;
  titulo: string;
  cuerpo: string;
  tipo: TipoNotificacion;
  enlace?: string;
  leida: boolean;
  creadaEn: string;
}
