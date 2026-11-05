import type { EstadoTarjetaLean } from "@/types/leanTypes";

export interface MiembroAsignable {
  uid: string;
  nombre: string;
}

export interface TareaGanttOpcion {
  id: string;
  nombre: string;
}

export interface NuevaTareaPlanSemanal {
  tareaGanttId: string;
  nombreTarea: string;
  descripcion: string;
  cuadrilla: string;
  fechaInicioPropuesta: string;
  fechaFinPropuesta: string;
}

export const ETIQUETA_ESTADO: Record<EstadoTarjetaLean, string> = {
  POR_HACER: "Por hacer",
  EN_CURSO: "En curso",
  BLOQUEADA: "Bloqueada",
  TERMINADA: "Terminada",
};
