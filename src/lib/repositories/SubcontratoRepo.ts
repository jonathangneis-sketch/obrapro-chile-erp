import { db } from "../firebase";
import {
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, serverTimestamp,
} from "firebase/firestore";
import { Subcontrato, AprobacionPago, EstadoAprobacion } from "@/types/subcontratos";

export class SubcontratoRepository {
  /**
   * SUBCONTRATOS
   */
  async listSubcontratos(projectId: string): Promise<Subcontrato[]> {
    const q = query(
      collection(db, "proyectos", projectId, "subcontratos"),
      orderBy("razonSocial", "asc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Subcontrato));
  }

  async getSubcontrato(projectId: string, rut: string): Promise<Subcontrato | null> {
    const ref = doc(db, "proyectos", projectId, "subcontratos", rut);
    const snap = await getDoc(ref);
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Subcontrato) : null;
  }

  async addSubcontrato(projectId: string, rut: string, data: Omit<Subcontrato, "id" | "_ts">): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "subcontratos", rut);
    await setDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  async updateSubcontrato(projectId: string, rut: string, data: Partial<Omit<Subcontrato, "id" | "_ts">>): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "subcontratos", rut);
    await updateDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  /**
   * KANBAN DE APROBACIONES DE PAGO
   */
  async listAprobaciones(projectId: string): Promise<AprobacionPago[]> {
    const q = query(
      collection(db, "proyectos", projectId, "aprobaciones_pago"),
      orderBy("_ts", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AprobacionPago));
  }

  async addAprobacion(projectId: string, data: Omit<AprobacionPago, "id" | "_ts">): Promise<string> {
    const ref = await addDoc(collection(db, "proyectos", projectId, "aprobaciones_pago"), {
      ...data,
      _ts: serverTimestamp(),
    });
    return ref.id;
  }

  async updateEstadoAprobacion(projectId: string, aprobacionId: string, nuevoEstado: EstadoAprobacion, firmaData?: Record<string, Record<string, string>>): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "aprobaciones_pago", aprobacionId);

    const updatePayload: Record<string, unknown> = {
      estadoActual: nuevoEstado,
      _ts: serverTimestamp(),
    };

    if (firmaData) {
      Object.assign(updatePayload, firmaData);
    }

    await updateDoc(ref, updatePayload);
  }
}
