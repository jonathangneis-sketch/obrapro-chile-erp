import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
  increment,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export class ActivosRepository {
  // --- Inventario / Bodega ---
  async listInventario<T = Record<string, unknown>>(
    orgId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "activos_inventario"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T & { id: string });
  }

  async saveInventario<T extends object>(orgId: string, data: T) {
    const docRef = await addDoc(collection(db, "activos_inventario"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  /**
   * Ajusta el stock por DELTA, no por valor absoluto.
   *
   * ⚠ BUG CORREGIDO (07-ago-2026): antes era
   *     updateStock(id, stockActual) → updateDoc(..., { stockActual })
   * es decir, sobreescribía el stock con un valor calculado en el cliente.
   * Eso es una condición de carrera clásica ("lost update"): si dos personas
   * leen stock=10 y una suma 5 y otra resta 3, ambas escriben un absoluto
   * (15 y 7) y la última en llegar borra el efecto de la otra — el stock
   * queda mal y sin rastro de por qué.
   *
   * `increment()` resuelve el delta en el SERVIDOR de forma atómica, así que
   * las operaciones concurrentes se acumulan en vez de pisarse. Es el mismo
   * criterio que ya usa `bodegaRepository` (ver su cabecera: "stockActual
   * siempre se modifica con FieldValue.increment").
   *
   * @param delta Cantidad a sumar (positiva) o restar (negativa).
   */
  async ajustarStock(id: string, delta: number) {
    await updateDoc(doc(db, "activos_inventario", id), {
      stockActual: increment(delta),
    });
  }

  // --- Maquinaria ---
  async listMaquinaria<T = Record<string, unknown>>(
    orgId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "activos_maquinaria"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T & { id: string });
  }

  async saveMaquinaria<T extends object>(orgId: string, data: T) {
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
  async listTraslados<T = Record<string, unknown>>(
    orgId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "activos_traslados"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T & { id: string });
  }

  async saveTraslado<T extends object>(orgId: string, data: T) {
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
