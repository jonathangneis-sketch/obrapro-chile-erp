export type TipoDependencia = "FS" | "SS";

export interface Dependencia {
  tareaId: string;
  tipo: TipoDependencia;
  desfase: number; // días de desfase, puede ser negativo
}

export interface Tarea {
  id: string;
  nombre: string;
  inicio: Date; // fecha de inicio planificada
  duracion: number; // duración en días hábiles
  dependencias: Dependencia[]; // predecesoras detalladas
  responsable?: string;
  avance: number; // 0–100 (porcentaje completado)
  peso?: number; // peso relativo para Curva S (por defecto es igual a duracion)
  
  // Para futura integración con NCh11566
  codigoNch?: string; 
  rendimiento?: number; 
}

export interface TareaCalculada extends Tarea {
  fin: Date; // inicio + duracion (considerando días hábiles)
  inicioTemprano: Date; // ES (Early Start)
  finTemprano: Date; // EF (Early Finish)
  inicioTardio: Date; // LS (Late Start)
  finTardio: Date; // LF (Late Finish)
  holgura: number; // TF = LF - EF (en días hábiles)
  esRutaCritica: boolean; // holgura === 0
  avancePlanif?: number; // progreso esperado a hoy
}

export interface PuntoCurvaS {
  fecha: Date;
  avancePct: number; // 0–100 — avance ponderado acumulado
}
