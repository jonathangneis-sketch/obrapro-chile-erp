import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export class ActivosRepository {
  // --- Inventario / Bodega ---
  async listInventario(orgId: string) {
    const q = query(
      collection(db, "activos_inventario"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveInventario(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "activos_inventario"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateStock(id: string, stockActual: number) {
    await updateDoc(doc(db, "activos_inventario", id), { stockActual });
  }

  // --- Maquinaria ---
  async listMaquinaria(orgId: string) {
    const q = query(
      collection(db, "activos_maquinaria"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveMaquinaria(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "activos_maquinaria"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateMaquinariaEstado(id: string, estado: string) {
    await updateDoc(doc(db, "activos_maquinaria", id), { estado });
  }

  // --- Traslados y Asignaciones ---
  async listTraslados(orgId: string) {
    const q = query(
      collection(db, "activos_traslados"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveTraslado(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "activos_traslados"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateTrasladoEstado(id: string, estado: string) {
    await updateDoc(doc(db, "activos_traslados", id), { estado });
  }
}

export const activosRepository = new ActivosRepository();
