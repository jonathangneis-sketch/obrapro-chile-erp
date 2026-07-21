import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { Trabajador, RegistroAsistenciaMensual } from "@/types/rrhh";

export class RRHHRepository {
  /**
   * TRABAJADORES
   * Se guardan a nivel de organización para poder rotarlos entre proyectos.
   */
  async listTrabajadores(
    organizationId: string,
    projectId?: string,
  ): Promise<Trabajador[]> {
    let q = query(
      collection(db, "organizaciones", organizationId, "trabajadores"),
      orderBy("apellidos", "asc"),
    );

    // Si se pasa projectId, filtramos solo los asignados a esa obra
    if (projectId) {
      q = query(
        collection(db, "organizaciones", organizationId, "trabajadores"),
        where("projectId", "==", projectId),
        // Firebase requiere un índice compuesto si mezclamos where() con orderBy().
        // Para el MVP, si filtramos por projectId traemos todos y ordenamos en memoria.
      );
    }

    const snap = await getDocs(q);
    const trabajadores = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Trabajador,
    );

    if (projectId) {
      trabajadores.sort((a, b) => a.apellidos.localeCompare(b.apellidos));
    }

    return trabajadores;
  }

  async addTrabajador(
    organizationId: string,
    rut: string,
    data: Omit<Trabajador, "id" | "organizationId" | "_ts">,
  ): Promise<void> {
    const ref = doc(db, "organizaciones", organizationId, "trabajadores", rut);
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
    const ref = doc(db, "organizaciones", organizationId, "trabajadores", rut);
    await updateDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  /**
   * ASISTENCIA
   * Se guarda a nivel de proyecto para que el Residente lleve el control local.
   */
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
    // Usamos el mesCorte como ID del documento (Ej: "2026-06")
    const ref = doc(db, "proyectos", projectId, "asistencia", data.mesCorte);
    await setDoc(
      ref,
      {
        ...data,
        _ts: serverTimestamp(),
      },
      { merge: true },
    ); // Merge es clave para no pisar días ya marcados si alguien actualiza parcial
  }
}
