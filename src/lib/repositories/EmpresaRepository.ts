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

export class EmpresaRepository {
  // --- Estrategia y Metas (OKRs / KPIs corporativos) ---
  async listObjetivos(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "empresa_objetivos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveObjetivo(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "empresa_objetivos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateObjetivoAvance(id: string, valorActual: number, estado: string) {
    await updateDoc(doc(db, "empresa_objetivos", id), { valorActual, estado });
  }

  // --- Directorio y Actas ---
  async listActas(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "empresa_actas_directorio"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveActa(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "empresa_actas_directorio"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateActaEstado(id: string, estado: string) {
    await updateDoc(doc(db, "empresa_actas_directorio", id), { estado });
  }

  // --- Auditoría Interna ---
  async listAuditoriasInternas(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "empresa_auditorias_internas"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveAuditoriaInterna(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "empresa_auditorias_internas"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateAuditoriaInternaResultado(id: string, resultado: string) {
    await updateDoc(doc(db, "empresa_auditorias_internas", id), { resultado });
  }
}

export const empresaRepository = new EmpresaRepository();
