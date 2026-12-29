import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import { vinculoCon } from "@/lib/domain/programacion/planificador";
import { barraParaDhtmlx, tipoADhtmlx } from "@/lib/domain/programacion/edicion";
import { escapeHtml } from "@/lib/utils/escapeHtml";
import { formatFechaCL } from "@/lib/utils/fechaChile";

/** Tareas y enlaces en la forma que dibuja dhtmlx-gantt. */
export function datosGantt(
  tareas: readonly NodoGantt[],
  opciones: {
    nombreDe: (t: NodoGantt) => string;
    /** Con dependencias circulares no hay holguras ni ruta crítica que mostrar. */
    hayCiclo: boolean;
    variacion: ReadonlyMap<string, number> | null;
  },
) {
  const data = tareas.flatMap((t) => {
    const barra = barraParaDhtmlx(t);
    if (!barra) return [];
    const varDias = opciones.variacion?.get(t.tareaId);
    return [{
      id: t.tareaId,
      text: escapeHtml(opciones.nombreDe(t)),
      ...barra,
      ...(t.duracionDias === 0 ? { type: "milestone" } : {}),
      progress: Math.min(100, Math.max(0, t.avanceReal || 0)) / 100,
      // La lista muestra días hábiles y el último día de trabajo, no las
      // fechas internas de dhtmlx (días corridos y término exclusivo).
      inicio: formatFechaCL(t.inicioEstimado),
      termino: formatFechaCL(t.terminoEstimado),
      dias: `${t.duracionDias}${t.duracionEstimada ? "?" : ""}`,
      holgura: opciones.hayCiclo ? "" : String(t.holgura),
      variacion: varDias === undefined ? "" : varDias > 0 ? `+${varDias}` : String(varDias),
      // Rojo = ruta crítica; el resto en gris de marca (dhtmlx las pinta azules).
      color: !opciones.hayCiclo && t.holgura === 0 ? "var(--status-error)" : "#6B6B76",
    }];
  });
  const visibles = new Set(data.map((d) => d.id));
  const links = tareas.flatMap((t) =>
    [...new Set(t.predecesoras ?? [])]
      .filter((pred) => visibles.has(pred) && visibles.has(t.tareaId))
      .map((pred, idx) => ({
        id: `${pred}-${t.tareaId}-${idx}`,
        source: pred,
        target: t.tareaId,
        type: tipoADhtmlx(vinculoCon(t, pred).tipo),
      })),
  );
  return { data, links };
}
