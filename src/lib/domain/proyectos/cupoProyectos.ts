/**
 * Regla del cupo de proyectos del plan (pura, sin Firestore).
 *
 * Qué consume cupo: todo proyecto que sigue vivo (en estudio, adjudicado,
 * activo, pausado o en recepción) y cualquiera cuyo estado no se reconozca o
 * no exista (proyectos antiguos sin estado cuentan como activos, a propósito).
 *
 * Qué NO consume cupo: los proyectos terminados (FINALIZADO y sus formas
 * antiguas: completado, terminado, cerrado) y los archivados (HISTORICO /
 * archivado). Así quien trabaja por encargo puede cerrar una obra y liberar
 * lugar para la siguiente sin cambiar de plan.
 *
 * La interpretación de las tres formas de estado que conviven en `proyectos`
 * vive en `faseDeProyecto`; aquí solo se decide cuáles fases liberan cupo.
 */
import { faseDeProyecto, type FaseProyecto } from "./vistaProyecto";
import { esProyectoEjemplo } from "./obraEjemploId";
import type { Plan } from "@/types/billing";

const FASES_QUE_LIBERAN_CUPO: readonly FaseProyecto[] = ["finalizado", "historico"];

/** Estado con que se guarda un proyecto archivado (ya existe en `EstadoProyecto`). */
export const ESTADO_ARCHIVADO = "HISTORICO";
/** Estado al que vuelve un proyecto reabierto si no se sabe en cuál estaba. */
export const ESTADO_REABIERTO_POR_DEFECTO = "ACTIVO";

/**
 * ¿Este proyecto ocupa un lugar del cupo del plan?
 * `fase` es el campo alternativo de proyectos con la forma `Project` antigua.
 */
export function estadoConsumeCupo(estado: unknown, fase?: unknown): boolean {
  return !FASES_QUE_LIBERAN_CUPO.includes(faseDeProyecto({ estado, fase }));
}

/**
 * ¿Este documento de proyecto ocupa un lugar del cupo? Como `estadoConsumeCupo`,
 * pero además la obra de ejemplo de la organización nunca cuenta (30-dic-2026).
 */
export function proyectoConsumeCupo(p: {
  id?: unknown;
  organizationId?: unknown;
  esEjemplo?: unknown;
  estado?: unknown;
  fase?: unknown;
}): boolean {
  if (esProyectoEjemplo(p)) return false;
  return estadoConsumeCupo(p.estado, p.fase);
}

/** ¿El proyecto está terminado o archivado (no consume cupo)? */
export function estaArchivadoOTerminado(estado: unknown, fase?: unknown): boolean {
  return !estadoConsumeCupo(estado, fase);
}

/**
 * Mensaje que ve la persona al llegar al límite. Sin jerga y según el plan:
 * cada plan sugiere el siguiente paso que le corresponde.
 */
export function mensajeLimiteProyectos(plan: Plan | string, nombrePlan: string, maxProyectos: number): string {
  const cantidad = `${maxProyectos} ${maxProyectos === 1 ? "proyecto activo" : "proyectos activos"}`;
  const liberar = "Puedes archivar los proyectos que ya terminaste para liberar lugar";
  if (plan === "free") {
    return `Tu plan ${nombrePlan} incluye ${cantidad} y ya lo estás usando. ${liberar}, o pasar al plan Profesional OGUC (hasta 5 proyectos) o al plan Constructora.`;
  }
  if (plan === "estudio") {
    return `Tu plan ${nombrePlan} incluye hasta ${cantidad} y ya los estás usando. ${liberar}, o pasar al plan Constructora.`;
  }
  return `Tu plan ${nombrePlan} incluye hasta ${cantidad} y ya los estás usando. ${liberar} o cambiar a un plan con más proyectos.`;
}
