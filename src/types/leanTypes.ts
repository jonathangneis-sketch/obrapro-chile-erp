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
  creadoEn: string;
  actualizadoEn: string;
}

export interface ColumnaLean {
  id: EstadoTarjetaLean;
  titulo: string;
  tarjetas: TarjetaLean[];
}
