export interface TareaGantt {
  id: string;
  projectId: string;
  nombre: string;
  partidaId?: string; // Vinculación al APU (opcional)
  fechaInicio: string; // YYYY-MM-DD
  fechaFin: string; // YYYY-MM-DD
  duracionDias: number;
  dependencias: string[]; // IDs de tareas predecesoras
  avanceReal: number; // 0 a 100
  costoDiarioGG?: number; // Costo de gastos generales asociado a esta tarea por día
}
