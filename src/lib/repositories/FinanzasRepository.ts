import { db } from "../firebase";
import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, orderBy, serverTimestamp,
} from "firebase/firestore";
import { Gasto, EstadoDePago } from "@/types/finanzas";

export class FinanzasRepository {
  /**
   * Gastos
   */
  async listGastos(projectId: string): Promise<Gasto[]> {
    const q = query(
      collection(db, "proyectos", projectId, "gastos"),
      orderBy("fechaEmision", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Gasto));
  }

  async addGasto(projectId: string, data: Omit<Gasto, "id" | "_ts">): Promise<string> {
    const ref = await addDoc(collection(db, "proyectos", projectId, "gastos"), {
      ...data,
      _ts: serverTimestamp(),
    });
    return ref.id;
  }

  async updateGasto(projectId: string, gastoId: string, data: Partial<Omit<Gasto, "id" | "_ts">>): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "gastos", gastoId);
    await updateDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  async deleteGasto(projectId: string, gastoId: string): Promise<void> {
    await deleteDoc(doc(db, "proyectos", projectId, "gastos", gastoId));
  }

  /**
   * Estados de Pago
   */
  async listEstadosDePago(projectId: string): Promise<EstadoDePago[]> {
    const q = query(
      collection(db, "proyectos", projectId, "estados_de_pago"),
      orderBy("numeroEdp", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as EstadoDePago));
  }

  async addEstadoDePago(projectId: string, data: Omit<EstadoDePago, "id" | "_ts">): Promise<string> {
    const ref = await addDoc(collection(db, "proyectos", projectId, "estados_de_pago"), {
      ...data,
      _ts: serverTimestamp(),
    });
    return ref.id;
  }

  async updateEstadoDePago(projectId: string, edpId: string, data: Partial<Omit<EstadoDePago, "id" | "_ts">>): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "estados_de_pago", edpId);
    await updateDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  async deleteEstadoDePago(projectId: string, edpId: string): Promise<void> {
    await deleteDoc(doc(db, "proyectos", projectId, "estados_de_pago", edpId));
  }
}
