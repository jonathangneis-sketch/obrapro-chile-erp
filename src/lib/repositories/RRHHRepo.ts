import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { Trabajador, RegistroAsistenciaMensual } from "@/types/rrhh";

/**
 * RRHHRepository — Repositorio legado para la vista de Asistencia.
 *
 * TRABAJADORES — Patrón canónico (DATA_MODEL.md §Organización):
 *   Colección plana raíz `trabajadores/` con campo `organizationId`.
 *   Migrado desde `organizaciones/{orgId}/trabajadores` el 04-ago-2026
 *   para unificar con HRRepository y RRHHDocumentosRepository.
 *   Script de backfill: `scripts/backfill-trabajadores-organizacion-a-plana.ts`
 *   (la referencia anterior a `backfill-users-a-usuarios.ts` era un error —
 *   ese script migra identidad de usuario, no trabajadores. Corregido
 *   05-ago-2026 junto con el fix de api/asistencia/qr y api/asistencia/marcar,
 *   que hasta entonces seguían leyendo la subcolección legada.)
 *
 * ASISTENCIA — Sigue bajo `proyectos/{id}/asistencia` (correcto, es dato
 *   de proyecto, no de organización — ver DATA_MODEL.md §Proyecto).
 */
export class RRHHRepository {
  // ────────────────────────────────────────────────────────────
  //  TRABAJADORES
  // ────────────────────────────────────────────────────────────

  async listTrabajadores(
    organizationId: string,
    projectId?: string,
  ): Promise<Trabajador[]> {
    // Colección plana canónica con filtro de tenant
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", organizationId),
      orderBy("apellidos", "asc"),
    );

    // Si se filtra por proyecto, traemos todos del org y filtramos en memoria
    // (evita índice compuesto en Firestore — aceptable para el volumen del MVP).
    const snap = await getDocs(q);
    let trabajadores = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Trabajador,
    );

    if (projectId) {
      trabajadores = trabajadores.filter((t) => t.proyectoId === projectId);
      trabajadores.sort((a, b) => a.apellidos.localeCompare(b.apellidos));
    }
    // proyectoId en Trabajador limita a 1 obra sin historial.
    // Futura mejora: subcolección asignaciones (desde/hasta) — ver DATA_MODEL.md §Deuda.

    return trabajadores;
  }

  async addTrabajador(
    organizationId: string,
    rut: string,
    data: Omit<Trabajador, "id" | "organizationId" | "_ts">,
  ): Promise<void> {
    // ID determinístico = RUT (clave natural del trabajador en Chile).
    // Idempotente: re-crear con el mismo RUT actualiza en vez de duplicar.
    const ref = doc(db, "trabajadores", rut);
    await setDoc(ref, {
      ...data,
      organizationId,
      _ts: serverTimestamp(),
    });
  }

  async updateTrabajador(
    organizationId: string,
    rut: string,
    data: Partial<Omit<Trabajador, "id" | "organizationId" | "_ts">>,
  ): Promise<void> {
    const ref = doc(db, "trabajadores", rut);
    await updateDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  // ────────────────────────────────────────────────────────────
  //  ASISTENCIA MENSUAL (resumen agregado, nivel proyecto)
  //  Colección: proyectos/{projectId}/asistencia/{mesCorte}
  // ────────────────────────────────────────────────────────────

  async getAsistenciaMensual(
    projectId: string,
    mesCorte: string,
  ): Promise<RegistroAsistenciaMensual | null> {
    const ref = doc(db, "proyectos", projectId, "asistencia", mesCorte);
    const snap = await getDoc(ref);
    return snap.exists()
      ? ({ id: snap.id, ...snap.data() } as RegistroAsistenciaMensual)
      : null;
  }

  async saveAsistenciaMensual(
    projectId: string,
    data: Omit<RegistroAsistenciaMensual, "id" | "_ts">,
  ): Promise<void> {
    // mesCorte como ID determinístico (ej: "2026-06").
    // merge: true evita pisar días ya marcados en actualizaciones parciales.
    const ref = doc(db, "proyectos", projectId, "asistencia", data.mesCorte);
    await setDoc(
      ref,
      {
        ...data,
        _ts: serverTimestamp(),
      },
      { merge: true },
    );
  }
}
