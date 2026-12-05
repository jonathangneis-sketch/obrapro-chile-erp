import {
  collection,
  doc,
  getDocs,
  writeBatch,
  serverTimestamp,
  setDoc,
  updateDoc,
  getDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { TareaGantt, TareaGanttInput } from "@/types/programacion";
import { Partida } from "@/types/core";
import { fechaISOChile } from "@/lib/utils/fechaChile";

// ── UTILIDADES DE FECHAS (Días Hábiles) ──────────────────────────────────────

/**
 * Suma días hábiles (Lunes a Viernes) a una fecha ISO (YYYY-MM-DD).
 */
export function sumarDiasHabiles(fechaIso: string, dias: number): string {
  const date = new Date(fechaIso + "T12:00:00Z");

  if (dias === 0) {
    while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    return date.toISOString().split("T")[0];
  }

  const isNegative = dias < 0;
  const paso = isNegative ? -1 : 1;
  const absDias = Math.abs(dias);
  let agregados = 0;

  while (agregados < absDias) {
    date.setUTCDate(date.getUTCDate() + paso);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) {
      agregados++;
    }
  }
  return date.toISOString().split("T")[0];
}

/**
 * Calcula la cantidad de días hábiles entre dos fechas.
 */
export function diasHabilesEntre(inicioIso: string, finIso: string): number {
  const inicio = new Date(inicioIso + "T12:00:00Z");
  const fin = new Date(finIso + "T12:00:00Z");

  if (inicio > fin) return -diasHabilesEntre(finIso, inicioIso);

  let dias = 0;
  const curr = new Date(inicio.getTime());

  while (curr < fin) {
    curr.setUTCDate(curr.getUTCDate() + 1);
    const day = curr.getUTCDay();
    if (day !== 0 && day !== 6) {
      dias++;
    }
  }
  return dias;
}

// ── SERVICIO CRUD ────────────────────────────────────────────────────────────

export async function crearTareaGantt(
  empresaId: string,
  proyectoId: string,
  input: TareaGanttInput,
): Promise<string> {
  const ref = doc(collection(db, "proyectos", proyectoId, "cronograma"));

  // Calcular avance inicial basado en la partida
  let avanceCalculado = 0;
  if (input.partidaId) {
    const pRef = doc(
      db,
      "proyectos",
      proyectoId,
      "presupuesto_partidas",
      input.partidaId,
    );
    const pSnap = await getDoc(pRef);
    if (pSnap.exists()) {
      const p = pSnap.data() as Partida;
      if (p.cantidad > 0) {
        avanceCalculado = ((p.cantidadEjecutada || 0) / p.cantidad) * 100;
        if (avanceCalculado > 100) avanceCalculado = 100;
      }
    }
  }

  const payload: TareaGantt = {
    ...input,
    id: ref.id,
    proyectoId,
    avanceCalculado,
    createdAt: serverTimestamp() as unknown,
    updatedAt: serverTimestamp() as unknown,
  };

  await setDoc(ref, payload);
  return ref.id;
}

/**
 * Genera el cronograma inicial desde el ITEMIZADO del proyecto
 * (cable Itemizado → Gantt del wedge, 21-jul-2026).
 *
 * Cada ítem del itemizado se convierte en una TareaGantt secuencial en
 * cadena (cada tarea depende de la anterior), partiendo hoy, con una
 * duración por defecto de 5 días hábiles POR PARTIDA. Las duraciones son
 * un punto de partida editable — el sistema no conoce rendimientos reales
 * de cuadrilla, así que no los inventa: deja una semana laboral estándar
 * y el usuario ajusta.
 *
 * No borra tareas existentes: si ya hay cronograma, se niega (el usuario
 * decide manualmente, nunca pisamos su programación).
 */
export async function generarCronogramaDesdeItemizado(
  empresaId: string,
  proyectoId: string,
): Promise<{ creadas: number } | { error: string }> {
  const { cargarItemsDesdeCubicaciones } = await import("./itemizadoService");

  const existentes = await getDocs(
    collection(db, "proyectos", proyectoId, "cronograma"),
  );
  if (!existentes.empty) {
    return {
      error: `Ya existen ${existentes.size} tareas en el cronograma. Elimínalas antes de regenerar.`,
    };
  }

  const items = await cargarItemsDesdeCubicaciones(proyectoId);
  if (!items || items.length === 0) {
    return {
      error:
        "No hay ítems en el itemizado. Genera primero la cubicación y sincronízala.",
    };
  }

  const DURACION_DEFECTO_DIAS = 5;
  const batch = writeBatch(db);
  let inicio = sumarDiasHabiles(fechaISOChile(), 0);
  let predecesoraId: string | null = null;
  let creadas = 0;

  for (const item of items) {
    const ref = doc(collection(db, "proyectos", proyectoId, "cronograma"));
    const fin = sumarDiasHabiles(inicio, DURACION_DEFECTO_DIAS - 1);
    const tarea: TareaGantt = {
      id: ref.id,
      organizationId: empresaId,
      proyectoId,
      partidaId: item.filaId,
      nombre: item.descripcion,
      fechaInicioPlanificada: inicio,
      fechaFinPlanificada: fin,
      predecesoras: predecesoraId ? [predecesoraId] : [],
      avanceCalculado: 0,
      createdAt: serverTimestamp() as unknown,
      updatedAt: serverTimestamp() as unknown,
    };
    batch.set(ref, tarea);
    predecesoraId = ref.id;
    inicio = sumarDiasHabiles(fin, 1);
    creadas++;
  }

  await batch.commit();
  return { creadas };
}

// ── MOTOR DE DESPLAZAMIENTO (Cálculo de Ruta Crítica) ────────────────────────

function buildTopologicalOrder(tareas: TareaGantt[]): TareaGantt[] {
  const map = new Map<string, TareaGantt>();
  tareas.forEach((t) => map.set(t.id, t));

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const order: TareaGantt[] = [];

  function visit(taskId: string) {
    if (visited.has(taskId)) return;
    if (visiting.has(taskId)) {
      throw new Error(
        `Referencia circular detectada en el cronograma (Tarea ID: ${taskId}). Imposible recalcular.`,
      );
    }
    visiting.add(taskId);

    const task = map.get(taskId);
    if (task && task.predecesoras) {
      for (const predId of task.predecesoras) {
        visit(predId);
      }
    }

    visiting.delete(taskId);
    visited.add(taskId);
    if (task) order.push(task);
  }

  for (const task of tareas) {
    if (!visited.has(task.id)) {
      visit(task.id);
    }
  }

  return order;
}

/**
 * Ejecuta el cálculo en cascada de dependencias.
 * Si A termina tarde, empuja B, lo cual empuja C, etc.
 */
export async function recalcularFechas(
  empresaId: string,
  proyectoId: string,
): Promise<void> {
  const cronogramaRef = collection(db, "proyectos", proyectoId, "cronograma");
  const snap = await getDocs(cronogramaRef);

  if (snap.empty) return;

  const tareas: TareaGantt[] = snap.docs.map(
    (d) => ({ ...d.data(), id: d.id }) as TareaGantt,
  );

  // 1. Ordenar topológicamente (detecta ciclos)
  let ordered: TareaGantt[];
  try {
    ordered = buildTopologicalOrder(tareas);
  } catch (e) {
    console.error("Error al recalcular cronograma:", e);
    throw e; // Aborta si hay ciclos
  }

  // 2. Map de estados mutables para ir calculando la cascada en memoria
  const stateMap = new Map<string, TareaGantt>();
  tareas.forEach((t) => stateMap.set(t.id, { ...t }));
  const modified = new Set<string>();

  // 3. Iterar y empujar sucesoras
  for (const task of ordered) {
    const currentState = stateMap.get(task.id)!;

    if (!currentState.predecesoras || currentState.predecesoras.length === 0) {
      continue;
    }

    let maxPredFin = "";

    for (const predId of currentState.predecesoras) {
      const pred = stateMap.get(predId);
      if (!pred) continue;

      // Si ya tiene fecha real de fin, rige esa. Si no, rige la planificada (que puede haber sido empujada en esta misma iteración).
      const finReferencia = pred.fechaFinReal || pred.fechaFinPlanificada;
      if (!maxPredFin || finReferencia > maxPredFin) {
        maxPredFin = finReferencia;
      }
    }

    if (maxPredFin) {
      // Fin a Inicio estricto: La tarea debe empezar al menos 1 día hábil después de que termina la predecesora más tardía.
      const minInicioPermitido = sumarDiasHabiles(maxPredFin, 1);

      if (currentState.fechaInicioPlanificada < minInicioPermitido) {
        // Calcular duración original
        const duracion = diasHabilesEntre(
          currentState.fechaInicioPlanificada,
          currentState.fechaFinPlanificada,
        );

        // Empujar fechas
        currentState.fechaInicioPlanificada = minInicioPermitido;
        currentState.fechaFinPlanificada = sumarDiasHabiles(
          minInicioPermitido,
          duracion,
        );

        modified.add(task.id);
      }
    }
  }

  // 4. Escribir cambios en lote (writeBatch)
  if (modified.size > 0) {
    const batch = writeBatch(db);
    for (const taskId of modified) {
      const t = stateMap.get(taskId)!;
      // Corregido el path para usar la misma referencia que la lectura inicial
      const ref = doc(db, "proyectos", proyectoId, "cronograma", taskId);
      batch.update(ref, {
        fechaInicioPlanificada: t.fechaInicioPlanificada,
        fechaFinPlanificada: t.fechaFinPlanificada,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

// ── LÍNEA BASE (BASELINE) Y DESVIACIONES ─────────────────────────────────────

/**
 * Congela la planificación actual copiando las fechas planificadas a la Línea Base.
 */
export async function fijarLineaBase(
  empresaId: string,
  proyectoId: string,
): Promise<void> {
  const cronogramaRef = collection(db, "proyectos", proyectoId, "cronograma");
  const snap = await getDocs(cronogramaRef);

  if (snap.empty) return;

  const batch = writeBatch(db);
  snap.forEach((d) => {
    const data = d.data() as TareaGantt;
    const ref = doc(db, "proyectos", proyectoId, "cronograma", d.id);
    batch.update(ref, {
      fechaInicioLineaBase: data.fechaInicioPlanificada,
      fechaFinLineaBase: data.fechaFinPlanificada,
      updatedAt: serverTimestamp(),
    });
  });

  await batch.commit();
}

/**
 * Calcula la desviación en días hábiles de una tarea.
 * Positivo = Atraso (malo). Negativo = Adelanto (bueno). 0 = A tiempo.
 * Si no hay línea base, retorna 0.
 */
export function calcularDesviacionDias(tarea: TareaGantt): number {
  if (!tarea.fechaFinLineaBase) return 0;

  // Si la tarea terminó, comparamos Fin Real vs Fin Línea Base
  if (tarea.avanceCalculado >= 100 && tarea.fechaFinReal) {
    return diasHabilesEntre(tarea.fechaFinLineaBase, tarea.fechaFinReal);
  }

  // Si no ha terminado, comparamos Fin Planificado Actual vs Fin Línea Base
  return diasHabilesEntre(tarea.fechaFinLineaBase, tarea.fechaFinPlanificada);
}

// ── ACTUALIZACIÓN DESDE LEAN (TERRENO) ───────────────────────────────────────

/**
 * Actualiza el avance calculado de una tarea en el Gantt y si llega a 100%, marca la fecha final.
 * Esta función es llamada por el Sincronizador Matemático (Lean Service).
 */
export async function actualizarAvanceReal(
  proyectoId: string,
  tareaId: string,
  avanceCalculado: number,
): Promise<void> {
  const ref = doc(db, "proyectos", proyectoId, "cronograma", tareaId);
  const snap = await getDoc(ref);

  if (!snap.exists()) return;
  const tarea = snap.data() as TareaGantt;

  const payload: Partial<TareaGantt> = {
    avanceCalculado,
    updatedAt: serverTimestamp(),
  };

  // Si llega a 100 y no tenía fecha final real
  if (avanceCalculado >= 100 && !tarea.fechaFinReal) {
    payload.fechaFinReal = fechaISOChile(); // Hoy (hora de Chile)
  }
  // Si bajó de 100, quitar la fecha final real
  else if (avanceCalculado < 100 && tarea.fechaFinReal) {
    payload.fechaFinReal = "";
  }

  // Si empezó (avance > 0) y no tenía fecha de inicio real
  if (avanceCalculado > 0 && !tarea.fechaInicioReal) {
    payload.fechaInicioReal = fechaISOChile();
  }

  await updateDoc(ref, payload);
}
