export type EstadoTarjetaLean =
  | "POR_HACER"
  | "EN_CURSO"
  | "BLOQUEADA"
  | "TERMINADA";

export interface TarjetaLean {
  id: string;
  tareaGanttId: string;
  nombreTarea: string; // Copia para display rápido
  descripcion: string;
  estado: EstadoTarjetaLean;
  cuadrilla: string;
  fechaInicioPropuesta: string; // ISO
  fechaFinPropuesta: string; // ISO
  restricciones?: string[]; // Ej: ["Falta VB ITO", "Material retrasado"]
  porcentajeAvance: number; // 0 a 100
  /**
   * Responsable de la tarjeta (auditoría 24-sep-2026: antes no existía este
   * campo — no había forma de decir "esta tarea es de Juan" dentro del
   * tablero). Opcional a propósito: una tarjeta puede crearse sin asignar
   * todavía.
   */
  asignadoA?: {
    uid: string;
    nombre: string;
  };
  creadoEn: string;
  actualizadoEn: string;
}

export interface ColumnaLean {
  id: EstadoTarjetaLean;
  titulo: string;
  tarjetas: TarjetaLean[];
}
