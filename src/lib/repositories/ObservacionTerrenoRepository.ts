import { db } from "../firebase";
import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { ObservacionTerreno, EstadoObservacion } from "@/types/observaciones";

/**
 * ObservacionTerrenoRepository — Punchlist / no conformidades levantadas en terreno.
 *
 * Colección: proyectos/{proyectoId}/observaciones_terreno/{autoId}
 * Nivel: Proyecto (ver DATA_MODEL.md §Proyecto).
 *
 * Antes de esta implementación, el componente QuickObservation solo mostraba
 * un toast de éxito sin persistir nada — ver auditoría "OBRAPRO Enterprise OS"
 * (2026-09-30). Esta es la primera persistencia real del módulo Punchlist.
 */
export class ObservacionTerrenoRepository {
  private coleccion(proyectoId: string) {
    return collection(db, "proyectos", proyectoId, "observaciones_terreno");
  }

  async listObservaciones(
    proyectoId: string,
    estado?: EstadoObservacion,
  ): Promise<ObservacionTerreno[]> {
    const base = this.coleccion(proyectoId);
    const q = estado
      ? query(base, where("estado", "==", estado), orderBy("creadoEn", "desc"))
      : query(base, orderBy("creadoEn", "desc"));

    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as ObservacionTerreno,
    );
  }

  async addObservacion(
    proyectoId: string,
    data: Omit<ObservacionTerreno, "id" | "proyectoId" | "_ts">,
  ): Promise<string> {
    const ref = await addDoc(this.coleccion(proyectoId), {
      ...data,
      proyectoId,
      _ts: serverTimestamp(),
    });
    return ref.id;
  }

  async actualizarEstado(
    proyectoId: string,
    observacionId: string,
    nuevoEstado: EstadoObservacion,
    resueltoPor?: string,
  ): Promise<void> {
    const ref = doc(
      db,
      "proyectos",
      proyectoId,
      "observaciones_terreno",
      observacionId,
    );

    const payload: Record<string, unknown> = {
      estado: nuevoEstado,
      _ts: serverTimestamp(),
    };

    if (nuevoEstado === "resuelta" || nuevoEstado === "cerrada") {
      payload.resueltoPor = resueltoPor ?? null;
      payload.resueltoEn = new Date().toISOString();
    }

    await updateDoc(ref, payload);
  }

  async actualizarFoto(
    proyectoId: string,
    observacionId: string,
    fotoUrl: string,
  ): Promise<void> {
    const ref = doc(
      db,
      "proyectos",
      proyectoId,
      "observaciones_terreno",
      observacionId,
    );
    await updateDoc(ref, { fotoUrl, _ts: serverTimestamp() });
  }
}

export const observacionTerrenoRepository = new ObservacionTerrenoRepository();
