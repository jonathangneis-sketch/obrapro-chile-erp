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
  static async getContratos(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "crm_contratos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    // Ordenamiento por defecto
    docs.sort(
      (a: any, b: any) =>
        new Date(b.fechaTermino || 0).getTime() -
        new Date(a.fechaTermino || 0).getTime(),
    );
    return docs;
  }

  static async createContrato(orgId: string, data: any): Promise<any> {
    const docRef = await addDoc(collection(db, "crm_contratos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  // ── Propuestas / Cotizaciones (Colección plana) ──
  static async getPropuestas(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "crm_propuestas"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  static async createPropuesta(orgId: string, data: any): Promise<any> {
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
  static async getTicketsPostventa(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "crm_postventa"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  static async createTicketPostventa(orgId: string, data: any): Promise<any> {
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
