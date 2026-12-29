/**
 * OBRAPRO CHILE — Repositorio server-side del Asistente «Secretario de reuniones».
 *
 * SERVER-ONLY (Admin SDK: salta las reglas). Cada método recibe un `proyectoId`
 * que la ruta ya validó contra la organización del token (`crearRutaAsistente`
 * → `assertAccesoProyecto`); aquí no se vuelve a decidir pertenencia.
 *
 * Colecciones (solo-servidor para el cliente, ver firestore.rules):
 *   proyectos/{p}/asistente_reuniones/{reunionId}
 *   proyectos/{p}/asistente_reuniones/{reunionId}/transcripcion/segmentos
 *   proyectos/{p}/asistente_compromisos/{compromisoId}
 * Lecturas (no escribe): proyectos/{p}/plan_semanal, herramientas/programacion
 * (o proyectos/{p}/cronograma), presupuesto_partidas y organizaciones/{orgId}.
 */

import { adminDb } from "@/lib/firebaseAdmin";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { aISODia, aplicarAvanceDesdePartidas, planificarCronograma } from "@/lib/domain/programacion/planificador";
import { leerSemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { leerLineaBase } from "@/lib/domain/programacion/edicion";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import type {
  Compromiso,
  EstadoTarjeta,
  Reunion,
  Segmento,
  TareaCronograma,
  TarjetaPlan,
} from "@/lib/domain/asistentes/reuniones/tipos";

export const COL_REUNIONES = "asistente_reuniones";
export const COL_COMPROMISOS = "asistente_compromisos";

/** Persistencia del asistente (inyectable en tests). */
export interface RepositorioReuniones {
  listarReuniones(proyectoId: string): Promise<Reunion[]>;
  obtenerReunion(proyectoId: string, id: string): Promise<Reunion | null>;
  guardarReunion(proyectoId: string, reunion: Reunion): Promise<void>;
  eliminarReunion(proyectoId: string, id: string): Promise<void>;
  obtenerSegmentos(proyectoId: string, reunionId: string): Promise<Segmento[] | null>;
  guardarSegmentos(proyectoId: string, reunionId: string, segmentos: Segmento[]): Promise<void>;
  listarCompromisos(proyectoId: string): Promise<Compromiso[]>;
  obtenerCompromiso(proyectoId: string, id: string): Promise<Compromiso | null>;
  guardarCompromisos(proyectoId: string, compromisos: Compromiso[]): Promise<void>;
  eliminarCompromisos(proyectoId: string, ids: string[]): Promise<void>;
  nuevoId(proyectoId: string, coleccion: "reuniones" | "compromisos"): string;
}

/** Datos de la obra que el asistente SOLO lee (no los escribe nunca). */
export interface FuentesObra {
  leerTarjetas(proyectoId: string): Promise<TarjetaPlan[]>;
  leerTareas(proyectoId: string): Promise<TareaCronograma[]>;
  leerNombreProyecto(proyectoId: string): Promise<string | null>;
  leerOrganizacion(organizationId: string): Promise<Record<string, unknown> | null>;
}

const ESTADOS_TARJETA: readonly EstadoTarjeta[] = ["POR_HACER", "EN_CURSO", "BLOQUEADA", "TERMINADA"];

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v : undefined);

function aTarjeta(id: string, d: Record<string, unknown>): TarjetaPlan {
  const estado = ESTADOS_TARJETA.includes(d.estado as EstadoTarjeta) ? (d.estado as EstadoTarjeta) : "POR_HACER";
  const asig = d.asignadoA as { uid?: unknown; nombre?: unknown } | null | undefined;
  return {
    id,
    tareaGanttId: str(d.tareaGanttId),
    nombreTarea: str(d.nombreTarea) ?? "(sin nombre)",
    estado,
    cuadrilla: str(d.cuadrilla),
    fechaInicioPropuesta: str(d.fechaInicioPropuesta),
    fechaFinPropuesta: str(d.fechaFinPropuesta),
    restricciones: Array.isArray(d.restricciones) ? d.restricciones.filter((r): r is string => typeof r === "string") : [],
    asignadoA: asig && typeof asig.uid === "string" && typeof asig.nombre === "string" ? { uid: asig.uid, nombre: asig.nombre } : undefined,
  };
}

function aTarea(id: string, d: Record<string, unknown>): TareaCronograma {
  return {
    id,
    nombre: str(d.nombre) ?? "(sin nombre)",
    fechaFinPlanificada: str(d.fechaFinPlanificada),
    fechaFinLineaBase: str(d.fechaFinLineaBase),
    avanceCalculado: typeof d.avanceCalculado === "number" ? d.avanceCalculado : 0,
  };
}

/** Tareas de la pantalla Programación con las fechas que ella muestra. */
export function tareasDesdeProgramacion(
  data: Record<string, unknown>,
  partidas: readonly { id: string; descripcion?: string | null; avancePct?: unknown }[],
): TareaCronograma[] {
  const nodos = (data.tareas as (NodoGantt | null)[]).filter((t): t is NodoGantt => !!t && !!str(t.tareaId));
  const plan = planificarCronograma(nodos, { semana: leerSemanaLaboral(data.semanaLaboral) });
  const base = new Map(leerLineaBase(data.lineaBase)?.tareas.map((t) => [t.tareaId, t.termino]));
  const nombre = new Map(partidas.map((p) => [p.id, p.descripcion]));
  const avances = partidas.map((p) => ({ id: p.id, avancePct: typeof p.avancePct === "number" ? p.avancePct : undefined }));
  return aplicarAvanceDesdePartidas(plan.tareas, avances).map((t) => ({
    id: t.tareaId,
    nombre: str(t.nombre) ?? nombre.get(t.partidaId) ?? str(t.partidaId) ?? "(sin nombre)",
    fechaFinPlanificada: aISODia(t.terminoEstimado) ?? undefined,
    fechaFinLineaBase: base.get(t.tareaId),
    avanceCalculado: Number(t.avanceReal) || 0,
  }));
}

export class ReunionesAdminRepository implements RepositorioReuniones, FuentesObra {
  private reuniones(p: string) {
    return adminDb().collection("proyectos").doc(p).collection(COL_REUNIONES);
  }
  private compromisos(p: string) {
    return adminDb().collection("proyectos").doc(p).collection(COL_COMPROMISOS);
  }

  nuevoId(proyectoId: string, coleccion: "reuniones" | "compromisos"): string {
    return (coleccion === "reuniones" ? this.reuniones(proyectoId) : this.compromisos(proyectoId)).doc().id;
  }

  async listarReuniones(proyectoId: string): Promise<Reunion[]> {
    const snap = await this.reuniones(proyectoId).orderBy("fecha", "desc").limit(200).get();
    return snap.docs.map((d) => ({ ...(d.data() as Reunion), id: d.id }));
  }

  async obtenerReunion(proyectoId: string, id: string): Promise<Reunion | null> {
    const snap = await this.reuniones(proyectoId).doc(id).get();
    return snap.exists ? { ...(snap.data() as Reunion), id: snap.id } : null;
  }

  async guardarReunion(proyectoId: string, reunion: Reunion): Promise<void> {
    await this.reuniones(proyectoId).doc(reunion.id).set(sinUndefined(reunion));
  }

  async eliminarReunion(proyectoId: string, id: string): Promise<void> {
    const ref = this.reuniones(proyectoId).doc(id);
    await ref.collection("transcripcion").doc("segmentos").delete();
    await ref.delete();
  }

  async obtenerSegmentos(proyectoId: string, reunionId: string): Promise<Segmento[] | null> {
    const snap = await this.reuniones(proyectoId).doc(reunionId).collection("transcripcion").doc("segmentos").get();
    if (!snap.exists) return null;
    const s = (snap.data() as { segmentos?: Segmento[] }).segmentos;
    return Array.isArray(s) ? s : null;
  }

  async guardarSegmentos(proyectoId: string, reunionId: string, segmentos: Segmento[]): Promise<void> {
    await this.reuniones(proyectoId)
      .doc(reunionId)
      .collection("transcripcion")
      .doc("segmentos")
      .set(sinUndefined({ segmentos, actualizadoEn: new Date().toISOString() }));
  }

  async listarCompromisos(proyectoId: string): Promise<Compromiso[]> {
    const snap = await this.compromisos(proyectoId).limit(1000).get();
    return snap.docs.map((d) => ({ ...(d.data() as Compromiso), id: d.id }));
  }

  async obtenerCompromiso(proyectoId: string, id: string): Promise<Compromiso | null> {
    const snap = await this.compromisos(proyectoId).doc(id).get();
    return snap.exists ? { ...(snap.data() as Compromiso), id: snap.id } : null;
  }

  async guardarCompromisos(proyectoId: string, compromisos: Compromiso[]): Promise<void> {
    for (let i = 0; i < compromisos.length; i += 400) {
      const batch = adminDb().batch();
      for (const c of compromisos.slice(i, i + 400)) batch.set(this.compromisos(proyectoId).doc(c.id), sinUndefined(c));
      await batch.commit();
    }
  }

  async eliminarCompromisos(proyectoId: string, ids: string[]): Promise<void> {
    for (let i = 0; i < ids.length; i += 400) {
      const batch = adminDb().batch();
      for (const id of ids.slice(i, i + 400)) batch.delete(this.compromisos(proyectoId).doc(id));
      await batch.commit();
    }
  }

  // ── Lecturas de otras fuentes de la obra ───────────────────────────────────

  async leerTarjetas(proyectoId: string): Promise<TarjetaPlan[]> {
    const snap = await adminDb().collection("proyectos").doc(proyectoId).collection("plan_semanal").limit(2000).get();
    return snap.docs.map((d) => aTarjeta(d.id, d.data()));
  }

  async leerTareas(proyectoId: string): Promise<TareaCronograma[]> {
    // La pantalla Programación guarda en `herramientas/programacion`; `cronograma`
    // es el modelo alternativo. Gana el primero que tenga datos, como en Lookahead.
    const obra = adminDb().collection("proyectos").doc(proyectoId);
    const prog = (await obra.collection("herramientas").doc("programacion").get()).data();
    const nodos = (prog?.data as { tareas?: unknown } | undefined)?.tareas;
    if (Array.isArray(nodos) && nodos.length > 0) {
      const partidas = await obra.collection("presupuesto_partidas").limit(3000).get();
      return tareasDesdeProgramacion(
        prog?.data as Record<string, unknown>,
        partidas.docs.map((d) => ({ id: d.id, descripcion: str(d.data().descripcion), avancePct: d.data().avancePct })),
      );
    }
    const snap = await obra.collection("cronograma").limit(3000).get();
    return snap.docs.map((d) => aTarea(d.id, d.data()));
  }

  async leerNombreProyecto(proyectoId: string): Promise<string | null> {
    const snap = await adminDb().collection("proyectos").doc(proyectoId).get();
    const d = snap.data() ?? {};
    return str(d.nombre) ?? str(d.name) ?? null;
  }

  async leerOrganizacion(organizationId: string): Promise<Record<string, unknown> | null> {
    const snap = await adminDb().collection("organizaciones").doc(organizationId).get();
    return snap.exists ? (snap.data() as Record<string, unknown>) : null;
  }
}

export const reunionesAdminRepository = new ReunionesAdminRepository();
