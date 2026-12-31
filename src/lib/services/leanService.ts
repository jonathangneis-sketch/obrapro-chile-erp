import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { TarjetaLean, EstadoTarjetaLean } from "@/types/leanTypes";
import { actualizarAvanceReal } from "./programacionService";
import { actualizarAvanceEnProgramacion } from "./lean/avanceProgramacion";

// ── CRUD TARJETAS LEAN ───────────────────────────────────────────────────────

/**
 * Obtiene todas las tarjetas Lean de un proyecto.
 */
export async function getTarjetasLean(
  proyectoId: string,
): Promise<TarjetaLean[]> {
  const q = query(collection(db, "proyectos", proyectoId, "plan_semanal"));
  const snap = await getDocs(q);

  if (snap.empty) return [];

  return snap.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
    } as TarjetaLean;
  });
}

/**
 * Crea una nueva tarjeta Lean.
 */
export async function crearTarjetaLean(
  proyectoId: string,
  input: Omit<TarjetaLean, "id" | "creadoEn" | "actualizadoEn">,
): Promise<string> {
  const ref = doc(collection(db, "proyectos", proyectoId, "plan_semanal"));

  const payload: TarjetaLean = {
    ...input,
    id: ref.id,
    creadoEn: new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
  };

  await setDoc(ref, payload);

  // Como creamos una tarjeta, se debe recalcular el avance de su tarea padre
  await sincronizarGantt(proyectoId, input.tareaGanttId);

  return ref.id;
}

/**
 * Actualiza el estado y/o avance de una tarjeta y dispara el sincronizador matemático.
 */
export async function moverTarjetaLean(
  proyectoId: string,
  tarjetaId: string,
  tareaGanttId: string,
  nuevoEstado: EstadoTarjetaLean,
  porcentajeFuerza?: number,
): Promise<void> {
  const ref = doc(db, "proyectos", proyectoId, "plan_semanal", tarjetaId);

  let avance = 0;
  if (nuevoEstado === "TERMINADA") {
    avance = 100;
  } else if (nuevoEstado === "EN_CURSO") {
    avance = porcentajeFuerza !== undefined ? porcentajeFuerza : 50; // default 50 si no se envía
  } else if (nuevoEstado === "POR_HACER" || nuevoEstado === "BLOQUEADA") {
    avance = 0;
  }

  await updateDoc(ref, {
    estado: nuevoEstado,
    porcentajeAvance: avance,
    actualizadoEn: new Date().toISOString(),
  });

  // MAGIA MATEMÁTICA: Disparar Sincronizador con Gantt
  await sincronizarGantt(proyectoId, tareaGanttId);
}

/**
 * Asigna (o quita, con `null`) el responsable de una tarjeta Lean.
 *
 * Agregado 24-sep-2026: antes las tarjetas no tenían ningún campo de
 * responsable — no había forma de decir "esta tarea es de Juan" dentro del
 * tablero de Plan Semanal.
 */
export async function asignarResponsableTarjeta(
  proyectoId: string,
  tarjetaId: string,
  asignadoA: { uid: string; nombre: string } | null,
): Promise<void> {
  const ref = doc(db, "proyectos", proyectoId, "plan_semanal", tarjetaId);
  await updateDoc(ref, {
    asignadoA: asignadoA ?? null,
    actualizadoEn: new Date().toISOString(),
  });
}

// ── SINCRONIZADOR MATEMÁTICO (Lean ↔ Gantt) ──────────────────────────────────

/**
 * Motor Sincronizador:
 * Toma todas las tarjetas Lean asociadas a una tarea de Gantt,
 * promedia sus porcentajes de avance, y envía ese avance global al Gantt.
 */
export async function sincronizarGantt(
  proyectoId: string,
  tareaGanttId: string,
): Promise<void> {
  const q = query(
    collection(db, "proyectos", proyectoId, "plan_semanal"),
    where("tareaGanttId", "==", tareaGanttId),
  );

  const snap = await getDocs(q);

  if (snap.empty) {
    // Si no hay tarjetas, el avance desde Lean es 0.
    await empujarAvance(proyectoId, tareaGanttId, 0);
    return;
  }

  let sumaAvance = 0;
  let cantidadTarjetas = 0;

  snap.forEach((doc) => {
    const data = doc.data() as TarjetaLean;
    sumaAvance += data.porcentajeAvance || 0;
    cantidadTarjetas++;
  });

  // Promedio Lineal Matemático
  let promedioAvance = 0;
  if (cantidadTarjetas > 0) {
    promedioAvance = Math.round(sumaAvance / cantidadTarjetas);
  }

  if (promedioAvance > 100) promedioAvance = 100;

  // Empujar a la capa Ejecutiva (Gantt)
  await empujarAvance(proyectoId, tareaGanttId, promedioAvance);
}

/**
 * El avance va a la carta Gantt de Programación; solo si la tarea no está ahí
 * (obras antiguas) se escribe en la colección `cronograma`.
 */
async function empujarAvance(
  proyectoId: string,
  tareaGanttId: string,
  avance: number,
): Promise<void> {
  const enProgramacion = await actualizarAvanceEnProgramacion(proyectoId, tareaGanttId, avance);
  if (!enProgramacion) await actualizarAvanceReal(proyectoId, tareaGanttId, avance);
}
