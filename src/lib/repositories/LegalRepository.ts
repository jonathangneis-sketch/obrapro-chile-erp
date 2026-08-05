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

export class LegalRepository {
  // --- Recepciones DOM ---
  async listRecepcionesDOM(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "recepciones_dom"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveRecepcionDOM(orgId: string, data: any) {
    await addDoc(collection(db, "recepciones_dom"), {
      ...data,
      organizationId: orgId,
      _ts: serverTimestamp(),
    });
  }

  // --- Permisos DOM ---
  async listPermisosDOM(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "permisos_dom"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async savePermisoDOM(orgId: string, data: any) {
    const ref = await addDoc(collection(db, "permisos_dom"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: ref.id, ...data };
  }

  async updatePermisoHitos(permisoId: string, hitos: any[]) {
    await updateDoc(doc(db, "permisos_dom", permisoId), { hitos });
  }

  async updatePermisoChecklist(
    permisoId: string,
    checklist: Record<string, boolean>,
  ) {
    await updateDoc(doc(db, "permisos_dom", permisoId), { checklist });
  }

  // --- Normativas ---
  async listNormativas(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "legal_normativas"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveNormativa(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "legal_normativas"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  // --- Auditorias ---
  async listAuditorias(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "legal_auditorias"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveAuditoria(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "legal_auditorias"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateAuditoriaEstado(id: string, estado: string) {
    await updateDoc(doc(db, "legal_auditorias", id), { estado });
  }

  // --- Informes ITO ---
  async listInformesITO(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "ito_informes"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveInformeITO(orgId: string, data: any) {
    await addDoc(collection(db, "ito_informes"), {
      ...data,
      organizationId: orgId,
      _ts: serverTimestamp(),
    });
  }

  // --- Expediente Técnico ---
  async listExpedienteDocs(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "expediente_docs"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveExpedienteDoc(orgId: string, data: any) {
    await addDoc(collection(db, "expediente_docs"), {
      ...data,
      organizationId: orgId,
      createdAt: serverTimestamp(),
    });
  }

  // --- Contratos Corporativos ---
  async listContratos(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "legal_contratos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveContrato(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "legal_contratos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateContratoEstado(id: string, estado: string) {
    await updateDoc(doc(db, "legal_contratos", id), { estado });
  }

  // --- Juicios y Demandas ---
  async listJuicios(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "legal_juicios"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveJuicio(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "legal_juicios"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateJuicioEstado(id: string, estado: string) {
    await updateDoc(doc(db, "legal_juicios", id), { estado });
  }

  // --- Pólizas y Garantías ---
  async listGarantias(orgId: string): Promise<any[]> {
    const q = query(
      collection(db, "legal_garantias"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveGarantia(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "legal_garantias"), {
      ...data,
      organizationId: orgId,
      // urlDocumento: URL de Firebase Storage del adjunto escaneado (opcional).
      // Se guarda cuando el usuario sube el PDF/imagen desde la UI.
      urlDocumento: data.urlDocumento ?? null,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  /**
   * Actualiza campos de una garantía existente.
   * Únicos campos admitidos: `estado`, `urlDocumento`, `fechaVencimiento`.
   * Usarse para:
   *   - Registrar la URL del adjunto tras la subida a Storage.
   *   - Marcar como Devuelta.
   *   - Prorrogar el vencimiento.
   */
  async updateGarantia(
    id: string,
    patch: { estado?: string; urlDocumento?: string; fechaVencimiento?: string },
  ) {
    await updateDoc(doc(db, "legal_garantias", id), {
      ...patch,
      actualizadoEn: serverTimestamp(),
    });
  }

  async updateGarantiaEstado(id: string, estado: string) {
    await updateDoc(doc(db, "legal_garantias", id), { estado });
  }
}

export const legalRepository = new LegalRepository();
