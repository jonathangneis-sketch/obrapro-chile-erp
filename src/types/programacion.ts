import { BaseEntity } from "./core";

/**
 * TareaGantt: Representa un nodo en la línea de tiempo del proyecto (Carta Gantt).
 * Es un modelo estrictamente plano, vinculado 1:1 o N:1 con una Partida del APU.
 */
export interface TareaGantt extends BaseEntity {
  proyectoId: string;
  partidaId: string; // Referencia estricta al catálogo APU
  nombre: string; // Hereda de la partida, pero puede editarse para claridad en Gantt

  // Planificación
  fechaInicioPlanificada: string; // ISO 8601 (YYYY-MM-DD)
  fechaFinPlanificada: string; // ISO 8601 (YYYY-MM-DD)

  // Línea Base (High-End Feature)
  fechaInicioLineaBase?: string; // Congelado al fijar línea base
  fechaFinLineaBase?: string; // Congelado al fijar línea base

  // Ejecución Real
  fechaInicioReal?: string; // ISO 8601, se marca al primer Parte Diario con avance
  fechaFinReal?: string; // ISO 8601, se marca al llegar al 100% de cantidadEjecutada

  // Grafo de Dependencias
  predecesoras: string[]; // Array de TareaGantt.id de las cuales depende esta tarea

  // Cálculo de Progreso (Derivado matemáticamente)
  // No se edita a mano; se infiere del servicio leyendo la Partida: (cantidadEjecutada / cantidad) * 100
  avanceCalculado: number; // 0 a 100

  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Omitimos las propiedades inmutables para la creación de una tarea nueva.
 */
export type TareaGanttInput = Omit<
  TareaGantt,
  "id" | "createdAt" | "updatedAt" | "avanceCalculado"
>;
