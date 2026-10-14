/**
 * Agenda AUTOMÁTICA de una reunión de obra, 100 % determinista (sin IA):
 * se arma con lo que ya está registrado y por eso cada ítem es rastreable a su
 * origen.
 *
 *   1. PPC de la semana anterior (si una reunión previa lo confirmó).
 *   2. Compromisos vencidos de reuniones anteriores (el más atrasado primero).
 *   3. Compromisos abiertos (por fecha; los sin plazo al final).
 *   4. Tarjetas del plan semanal bloqueadas.
 *   5. Restricciones declaradas en tarjetas aún no terminadas.
 *   6. Partidas atrasadas del cronograma (plazo planificado ya pasado y < 100 %).
 *
 * Los ítems manuales que agregó la persona se conservan al regenerar.
 */

import { diasHabilesEntre, esFechaISO } from "./fechas";
import { conEstado, ordenarCompromisos } from "./compromisos";
import { INFO_CAUSAS } from "./tipos";
import type {
  Compromiso,
  ItemAgenda,
  PpcConfirmado,
  PrioridadAgenda,
  TareaCronograma,
  TarjetaPlan,
} from "./tipos";

/** Restricción de otra fuente (p. ej. el lookahead): entra a la agenda tal cual. */
export interface RestriccionExterna {
  id: string;
  descripcion: string;
  responsable?: string | null;
  fechaLiberacion?: string | null;
  origen: string;
}

export interface EntradaAgenda {
  hoyISO: string;
  /** Todos los compromisos de la obra (de cualquier reunión). */
  compromisos: readonly Compromiso[];
  tarjetas: readonly TarjetaPlan[];
  tareas: readonly TareaCronograma[];
  /** PPC confirmado de la reunión previa más reciente. */
  ppcAnterior?: PpcConfirmado | null;
  restriccionesExternas?: readonly RestriccionExterna[];
  /** Se excluyen los compromisos de ESTA reunión (se agendan en la próxima). */
  reunionId?: string | null;
}

/** Tope por categoría: una agenda de 200 ítems no se lee ni se discute. */
export const MAX_ITEMS_POR_SECCION = 15;
export const MAX_ITEMS_AGENDA = 60;

const fmtFecha = (iso: string): string => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;

function nombreMostrable(t: string, max = 140): string {
  const limpio = t.replace(/\s+/g, " ").trim();
  return limpio.length > max ? `${limpio.slice(0, max - 1)}…` : limpio;
}

function prioridadPorAtraso(dias: number): PrioridadAgenda {
  return dias > 7 ? "alta" : dias > 0 ? "media" : "baja";
}

export function generarAgenda(e: EntradaAgenda): ItemAgenda[] {
  const items: ItemAgenda[] = [];
  const vistas = new Set<string>();
  const agregar = (it: ItemAgenda) => {
    if (vistas.has(it.id)) return;
    vistas.add(it.id);
    items.push(it);
  };

  // 1 · PPC anterior
  const p = e.ppcAnterior;
  if (p) {
    const principal = p.pareto[0];
    agregar({
      id: `ppc_anterior:${p.semana.inicio}`,
      tipo: "ppc_anterior",
      titulo:
        p.ppc === null
          ? `PPC semana ${fmtFecha(p.semana.inicio)}: sin actividades planificadas`
          : `PPC semana ${fmtFecha(p.semana.inicio)}: ${p.ppc.toLocaleString("es-CL")} % (${p.cumplidas} de ${p.planificadas})`,
      detalle: principal
        ? `Causa principal de incumplimiento: ${INFO_CAUSAS[principal.causa].etiqueta} (${principal.cantidad} de ${p.causas.length}).`
        : "Sin causas de incumplimiento registradas.",
      responsable: null,
      prioridad: p.ppc !== null && p.ppc < 60 ? "alta" : "media",
      fecha: p.semana.fin,
      diasAtraso: null,
      refId: null,
    });
  }

  // 2 y 3 · Compromisos
  const compromisos = ordenarCompromisos(
    e.compromisos
      .filter((c) => c.reunionId == null || c.reunionId !== (e.reunionId ?? null))
      .map((c) => conEstado(c, e.hoyISO)),
  );
  let nVencidos = 0;
  let nAbiertos = 0;
  for (const c of compromisos) {
    if (c.estadoEfectivo === "vencido" && nVencidos < MAX_ITEMS_POR_SECCION) {
      nVencidos++;
      agregar({
        id: `compromiso_vencido:${c.id}`,
        tipo: "compromiso_vencido",
        titulo: nombreMostrable(c.descripcion),
        detalle: `Vencido el ${fmtFecha(c.fechaCompromiso!)} (${c.diasAtraso} ${c.diasAtraso === 1 ? "día" : "días"} de atraso).`,
        responsable: c.responsable,
        prioridad: prioridadPorAtraso(c.diasAtraso ?? 0),
        fecha: c.fechaCompromiso,
        diasAtraso: c.diasAtraso,
        refId: c.id,
      });
    } else if (c.estadoEfectivo === "abierto" && nAbiertos < MAX_ITEMS_POR_SECCION) {
      nAbiertos++;
      agregar({
        id: `compromiso_abierto:${c.id}`,
        tipo: "compromiso_abierto",
        titulo: nombreMostrable(c.descripcion),
        detalle: c.fechaCompromiso ? `Plazo ${fmtFecha(c.fechaCompromiso)}.` : "Sin plazo definido.",
        responsable: c.responsable,
        prioridad: "media",
        fecha: c.fechaCompromiso,
        diasAtraso: null,
        refId: c.id,
      });
    }
  }

  // 4 · Tarjetas bloqueadas
  const bloqueadas = e.tarjetas
    .filter((t) => t.estado === "BLOQUEADA")
    .sort((a, b) => (a.fechaFinPropuesta ?? "9999").localeCompare(b.fechaFinPropuesta ?? "9999") || a.nombreTarea.localeCompare(b.nombreTarea, "es"))
    .slice(0, MAX_ITEMS_POR_SECCION);
  const idsBloqueadas = new Set(bloqueadas.map((t) => t.id));
  for (const t of bloqueadas) {
    const restr = (t.restricciones ?? []).filter((r) => r.trim());
    agregar({
      id: `tarjeta_bloqueada:${t.id}`,
      tipo: "tarjeta_bloqueada",
      titulo: nombreMostrable(t.nombreTarea),
      detalle: restr.length > 0 ? `Bloqueada. Restricciones: ${restr.join("; ")}.` : "Bloqueada sin restricción registrada.",
      responsable: t.asignadoA?.nombre ?? null,
      prioridad: "alta",
      fecha: t.fechaFinPropuesta && esFechaISO(t.fechaFinPropuesta.slice(0, 10)) ? t.fechaFinPropuesta.slice(0, 10) : null,
      diasAtraso: null,
      refId: t.id,
    });
  }

  // 5 · Restricciones de tarjetas no terminadas (las bloqueadas ya las traen)
  const conRestriccion = e.tarjetas
    .filter((t) => t.estado !== "TERMINADA" && !idsBloqueadas.has(t.id) && (t.restricciones ?? []).some((r) => r.trim()))
    .sort((a, b) => a.nombreTarea.localeCompare(b.nombreTarea, "es"))
    .slice(0, MAX_ITEMS_POR_SECCION);
  for (const t of conRestriccion) {
    agregar({
      id: `restriccion:${t.id}`,
      tipo: "restriccion",
      titulo: nombreMostrable(t.nombreTarea),
      detalle: `Restricciones: ${(t.restricciones ?? []).filter((r) => r.trim()).join("; ")}.`,
      responsable: t.asignadoA?.nombre ?? null,
      prioridad: "media",
      fecha: t.fechaFinPropuesta && esFechaISO(t.fechaFinPropuesta.slice(0, 10)) ? t.fechaFinPropuesta.slice(0, 10) : null,
      diasAtraso: null,
      refId: t.id,
    });
  }
  for (const r of (e.restriccionesExternas ?? []).slice(0, MAX_ITEMS_POR_SECCION)) {
    agregar({
      id: `restriccion:${r.origen}:${r.id}`,
      tipo: "restriccion",
      titulo: nombreMostrable(r.descripcion),
      detalle: `Restricción del ${r.origen}${r.fechaLiberacion ? `; liberación comprometida ${fmtFecha(r.fechaLiberacion)}` : ""}.`,
      responsable: r.responsable ?? null,
      prioridad: "media",
      fecha: r.fechaLiberacion && esFechaISO(r.fechaLiberacion) ? r.fechaLiberacion : null,
      diasAtraso: null,
      refId: r.id,
    });
  }

  // 6 · Partidas atrasadas (días hábiles respecto de hoy, no de la línea base)
  const atrasadas = e.tareas
    .filter((t) => esFechaISO(t.fechaFinPlanificada ?? "") && (t.fechaFinPlanificada as string) < e.hoyISO && (t.avanceCalculado ?? 0) < 100)
    .map((t) => ({ t, dias: diasHabilesEntre(t.fechaFinPlanificada as string, e.hoyISO) }))
    .filter((x) => x.dias > 0)
    .sort((a, b) => b.dias - a.dias || a.t.nombre.localeCompare(b.t.nombre, "es"))
    .slice(0, MAX_ITEMS_POR_SECCION);
  for (const { t, dias } of atrasadas) {
    agregar({
      id: `partida_atrasada:${t.id}`,
      tipo: "partida_atrasada",
      titulo: nombreMostrable(t.nombre),
      detalle: `Debía terminar el ${fmtFecha(t.fechaFinPlanificada as string)}; avance ${Math.round(t.avanceCalculado ?? 0)} %.`,
      responsable: null,
      prioridad: prioridadPorAtraso(dias),
      fecha: t.fechaFinPlanificada as string,
      diasAtraso: dias,
      refId: t.id,
    });
  }

  return items.slice(0, MAX_ITEMS_AGENDA);
}

/**
 * Regenera la agenda conservando los ítems manuales. Lo generado se reemplaza
 * por completo (no se acumula basura de ítems que ya no aplican).
 */
export function fusionarAgenda(nueva: readonly ItemAgenda[], actual: readonly ItemAgenda[]): ItemAgenda[] {
  const manuales = actual.filter((i) => i.tipo === "manual");
  return [...nueva, ...manuales].slice(0, MAX_ITEMS_AGENDA + 20);
}

export const ETIQUETA_TIPO_AGENDA: Record<ItemAgenda["tipo"], string> = {
  ppc_anterior: "PPC anterior",
  compromiso_vencido: "Compromiso vencido",
  compromiso_abierto: "Compromiso abierto",
  tarjeta_bloqueada: "Tarjeta bloqueada",
  restriccion: "Restricción",
  partida_atrasada: "Partida atrasada",
  manual: "Agregado a mano",
};
