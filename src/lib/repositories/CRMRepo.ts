import {
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { OportunidadComercial } from "@/types/crm";

export class CRMRepository {
  private static getCollectionRef(orgId: string) {
    return collection(db, "organizaciones", orgId, "crm_oportunidades");
  }

  static async getOportunidades(
    orgId: string,
  ): Promise<OportunidadComercial[]> {
    const q = query(this.getCollectionRef(orgId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data() as OportunidadComercial);
  }

  static async saveOportunidad(
    orgId: string,
    data: OportunidadComercial,
  ): Promise<void> {
    const docRef = doc(
      db,
      "organizaciones",
      orgId,
      "crm_oportunidades",
      data.id,
    );
    await setDoc(docRef, data, { merge: true });
  }

  static async deleteOportunidad(orgId: string, opId: string): Promise<void> {
    const docRef = doc(db, "organizaciones", orgId, "crm_oportunidades", opId);
    await deleteDoc(docRef);
  }

  // ── Contratos (Colección plana) ──
  static async getContratos<T extends { fechaTermino?: string } = Record<string, unknown> & { fechaTermino?: string }>(
    orgId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "crm_contratos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as T & { id: string },
    );
    // Ordenamiento por defecto
    docs.sort(
      (a, b) =>
        new Date(b.fechaTermino || 0).getTime() -
        new Date(a.fechaTermino || 0).getTime(),
    );
    return docs;
  }

  static async createContrato<T extends Record<string, unknown>>(
    orgId: string,
    data: T,
  ) {
    const docRef = await addDoc(collection(db, "crm_contratos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  // ── Propuestas / Cotizaciones (Colección plana) ──
  static async getPropuestas<T = Record<string, unknown>>(
    orgId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "crm_propuestas"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T & { id: string });
  }

  static async createPropuesta<T extends Record<string, unknown>>(
    orgId: string,
    data: T,
  ) {
    const docRef = await addDoc(collection(db, "crm_propuestas"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  static async updatePropuestaEstado(id: string, estado: string): Promise<void> {
    await setDoc(doc(db, "crm_propuestas", id), { estado }, { merge: true });
  }

  // ── Postventa / Tickets (Colección plana) ──
  static async getTicketsPostventa<T = Record<string, unknown>>(
    orgId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "crm_postventa"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T & { id: string });
  }

  static async createTicketPostventa<T extends Record<string, unknown>>(
    orgId: string,
    data: T,
  ) {
    const docRef = await addDoc(collection(db, "crm_postventa"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  static async updateTicketEstado(id: string, estado: string): Promise<void> {
    await setDoc(doc(db, "crm_postventa", id), { estado }, { merge: true });
  }
}
