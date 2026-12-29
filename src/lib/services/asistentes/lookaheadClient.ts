"use client";

/**
 * Lookahead — servicio de CLIENTE. Los componentes no llaman a `fetch` ni a
 * Firestore: pasan por aquí.
 *
 *  · Lecturas / acciones del asistente → /api/asistentes/lookahead/** (el
 *    servidor lee con Admin SDK y escribe los snapshots).
 *  · Importación de cronograma → `estadoHerramientaService` (el mismo servicio
 *    que usa la pantalla Programación: guarda versión, historial y auditoría).
 */

import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import type { PuntoCurvaS } from "@/lib/engines/motor-gantt";
import { curvaPlanificada, planificarImportadas } from "@/lib/domain/programacion/planificador";
import type { SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import type { NodoImportado } from "@/lib/domain/asistentes/lookahead/importacion";
import type { ResultadoLookahead } from "@/lib/domain/asistentes/lookahead/tipos";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import type { SeleccionRestriccion } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type { ResultadoCreacionTarjetas, ResumenGuardado } from "@/lib/services/asistentes/lookaheadService";

export type { ResultadoCreacionTarjetas, ResumenGuardado };

export interface RespuestaLookahead {
  resultado: ResultadoLookahead;
  advertenciasLectura: string[];
  origenCronograma: "programacion" | "cronograma" | "ninguno";
  snapshot: { id: string; guardadoEn: string; guardadoPor: string; resumen: ResumenGuardado | null } | null;
  generadoEn: string;
}

export class ErrorApiLookahead extends Error {
  constructor(mensaje: string, public codigo?: string, public status?: number) {
    super(mensaje);
    this.name = "ErrorApiLookahead";
  }
}

async function leerError(res: Response, porDefecto: string): Promise<ErrorApiLookahead> {
  let codigo: string | undefined;
  let mensaje = porDefecto;
  try {
    const j = (await res.clone().json()) as { error?: string; codigo?: string };
    codigo = j.codigo;
    mensaje = j.error || porDefecto;
  } catch {
    mensaje = await mensajeDeError(res, porDefecto);
  }
  return new ErrorApiLookahead(mensaje, codigo, res.status);
}

const BASE = "/api/asistentes/lookahead";

export async function obtenerLookahead(proyectoId: string, semanas: number): Promise<RespuestaLookahead> {
  const res = await authFetch(`${BASE}?proyectoId=${encodeURIComponent(proyectoId)}&semanas=${semanas}`);
  if (!res.ok) throw await leerError(res, "No se pudo calcular el lookahead.");
  return (await res.json()) as RespuestaLookahead;
}

async function postJSON<T>(url: string, cuerpo: unknown, porDefecto: string): Promise<T> {
  const res = await authFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  if (!res.ok) throw await leerError(res, porDefecto);
  return (await res.json()) as T;
}

export function generarResumen(proyectoId: string, semanas: number, regenerar = false) {
  return postJSON<{ resumen: ResumenGuardado; desdeCache: boolean }>(BASE, { proyectoId, semanas, regenerar }, "No se pudo generar el resumen.");
}

export function guardarResumen(
  proyectoId: string,
  semanas: number,
  resumen: { texto: string; accionesSugeridas: string[]; estado: EstadoAsistente },
) {
  return postJSON<{ id: string; guardadoEn: string; resumen: ResumenGuardado | null }>(`${BASE}/snapshot`, { proyectoId, semanas, resumen }, "No se pudo guardar el resumen.");
}

export function guardarSnapshotDelDia(proyectoId: string, semanas: number) {
  return postJSON<{ id: string; guardadoEn: string }>(`${BASE}/snapshot`, { proyectoId, semanas }, "No se pudo guardar el snapshot.");
}

export function crearTarjetasPlanSemanal(proyectoId: string, semanas: number, seleccion: SeleccionRestriccion[]) {
  return postJSON<ResultadoCreacionTarjetas>(`${BASE}/tarjetas`, { proyectoId, semanas, seleccion }, "No se pudieron crear las tarjetas.");
}

// ── Importación de cronograma ────────────────────────────────────────────────

type EstadoProgramacion = { tareas: NodoGantt[]; curvaS?: PuntoCurvaS[]; semanaLaboral?: SemanaLaboral };

/** Cuántas actividades tiene hoy la Programación de la obra (0 si no hay). */
export async function contarActividadesProgramacion(proyectoId: string): Promise<number> {
  const { estado } = await estadoHerramientaService.cargar<EstadoProgramacion>(proyectoId, "programacion");
  return estado?.data?.tareas?.length ?? 0;
}

/** "YYYY-MM-DD" → Date a mediodía UTC: el mismo día en UTC y en Chile (la pantalla Programación lee la fecha en UTC). */
function fechaAMediodiaUTC(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`);
}

/**
 * Escribe el cronograma importado en Programación (`herramientas/programacion`)
 * por el mismo servicio que usa esa pantalla. Si ya hay actividades exige
 * `reemplazar: true` (la versión anterior queda en el historial del servicio).
 */
export async function importarCronogramaAProgramacion(
  proyectoId: string,
  nodos: readonly NodoImportado[],
  opciones: { reemplazar: boolean; archivo: string; semanaLaboral?: SemanaLaboral },
): Promise<{ importadas: number; reemplazadas: number }> {
  const existentes = await contarActividadesProgramacion(proyectoId);
  if (existentes > 0 && !opciones.reemplazar) {
    throw new ErrorApiLookahead(`La obra ya tiene ${existentes} actividades en Programación. Confirma el reemplazo para importar.`, "cronograma_existente");
  }
  const semanaLaboral = opciones.semanaLaboral ?? 5;
  // Mismas fechas, holguras y curva S que calculará la pantalla Programación.
  const tareas = planificarImportadas(
    nodos.map((n) => ({
      tareaId: n.tareaId,
      partidaId: n.partidaId,
      duracionDias: n.duracionDias,
      predecesoras: n.predecesoras,
      vinculos: n.vinculos,
      recursos: [],
      avanceReal: n.avanceReal,
      holgura: n.holgura,
      inicioEstimado: fechaAMediodiaUTC(n.inicioISO),
    })),
    semanaLaboral,
  );
  const curvaS: PuntoCurvaS[] = curvaPlanificada(tareas, semanaLaboral);
  await estadoHerramientaService.guardar<EstadoProgramacion>(
    proyectoId,
    "programacion",
    { tareas, curvaS, semanaLaboral },
    `Importación de cronograma desde Excel (${opciones.archivo}, ${tareas.length} actividades)`,
  );
  return { importadas: tareas.length, reemplazadas: existentes };
}
