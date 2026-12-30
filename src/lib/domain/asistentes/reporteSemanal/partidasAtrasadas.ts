/**
 * Reporte del domingo — partidas más atrasadas.
 *
 * Para cada tarea de la Carta Gantt se compara el avance que el programa exigía
 * al domingo de la semana con el avance real de su partida:
 *
 *   planificado = días hábiles de inicio a corte ÷ días hábiles de la tarea × 100
 *   desvío      = planificado − real                       (puntos porcentuales)
 *   días        = round( desvío ÷ 100 × duración en días )  (equivalente de atraso)
 *
 * Los días son hábiles y se cuentan incluyendo el de inicio y el de corte, igual
 * que la Carta Gantt y el valor planificado del SPI (`valorPlanificado.ts`). Solo se listan tareas con desvío ≥ 1 punto
 * (el ruido de redondeo no es atraso), de mayor a menor número de días.
 */
import { diasHabilesIncluidos, sumarDiasHabiles, type SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { esFechaISO } from "./semana";
import { avanceRealPartida, redondear } from "./curvaS";
import type { PartidaAtrasada, PartidaFuente, TareaGanttFuente } from "./tipos";

export const UMBRAL_DESVIO_PCT = 1;
export const MAX_PARTIDAS_ATRASADAS = 8;

/** Último día de la tarea: el guardado o, si falta, el que sale de su duración en días hábiles. */
export function terminoEfectivo(t: TareaGanttFuente, semana: SemanaLaboral = 5): string | null {
  if (t.termino && esFechaISO(t.termino)) return t.termino;
  if (t.inicio && esFechaISO(t.inicio) && t.duracionDias > 0) {
    return sumarDiasHabiles(sumarDiasHabiles(t.inicio, 0, semana), Math.max(1, Math.round(t.duracionDias)) - 1, semana);
  }
  return null;
}

/** Avance planificado (0–100) de una tarea a una fecha de corte. `null` si no tiene fechas. */
export function planificadoTarea(t: TareaGanttFuente, corte: string, semana: SemanaLaboral = 5): number | null {
  if (!t.inicio || !esFechaISO(t.inicio)) return null;
  const fin = terminoEfectivo(t, semana);
  if (!fin) return null;
  if (corte < t.inicio) return 0;
  if (corte >= fin) return 100;
  const total = diasHabilesIncluidos(t.inicio, fin, semana);
  if (total <= 0) return 0;
  return (diasHabilesIncluidos(t.inicio, corte, semana) / total) * 100;
}

export function calcularPartidasAtrasadas(
  tareas: TareaGanttFuente[] | null,
  partidas: PartidaFuente[],
  corte: string,
  maximo = MAX_PARTIDAS_ATRASADAS,
  semana: SemanaLaboral = 5,
): PartidaAtrasada[] {
  if (!tareas || tareas.length === 0) return [];
  const porId = new Map(partidas.map((p) => [p.id, p]));
  const out: PartidaAtrasada[] = [];
  for (const t of tareas) {
    const planificado = planificadoTarea(t, corte, semana);
    if (planificado === null) continue;
    const partida = porId.get(t.partidaId);
    const real = partida
      ? (() => {
          const a = avanceRealPartida(partida);
          // Sin avance en el presupuesto, se respeta el de la tarea.
          return a.fuente === "ninguna" ? Math.min(100, Math.max(0, t.avanceReal || 0)) : a.pct;
        })()
      : Math.min(100, Math.max(0, t.avanceReal || 0));
    if (real >= 100) continue;
    const desvio = planificado - real;
    if (desvio < UMBRAL_DESVIO_PCT) continue;
    const fin = terminoEfectivo(t, semana);
    const dur = t.duracionDias > 0 ? t.duracionDias : fin && t.inicio ? diasHabilesIncluidos(t.inicio, fin, semana) : 0;
    out.push({
      partidaId: t.partidaId || t.tareaId,
      codigo: partida?.codigo ?? null,
      nombre: partida?.descripcion?.trim() || t.tareaId,
      planificadoPct: redondear(planificado, 1),
      realPct: redondear(real, 1),
      desvioPct: redondear(desvio, 1),
      diasAtraso: Math.round((desvio / 100) * dur),
    });
  }
  return out
    .sort((a, b) => b.diasAtraso - a.diasAtraso || b.desvioPct - a.desvioPct || a.nombre.localeCompare(b.nombre, "es"))
    .slice(0, maximo);
}
