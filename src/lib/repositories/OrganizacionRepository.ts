import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export class OrganizacionRepository {
  // --- Perfil de la Organización ---
  async getPerfil(orgId: string) {
    const docRef = doc(db, "organizaciones", orgId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  }

  async updatePerfil<T extends object>(orgId: string, data: T) {
    const docRef = doc(db, "organizaciones", orgId);
    await setDoc(
      docRef,
      {
        ...data,
        actualizadoEn: serverTimestamp(),
      },
      { merge: true },
    );
  }

  // --- Documentos ---
  async listDocumentos(orgId: string) {
    try {
      const q = query(
        collection(db, "organizaciones", orgId, "documentos"),
        orderBy("creadoEn", "desc"),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (error) {
      // Fallback without orderBy if index is missing
      const fallbackQ = query(
        collection(db, "organizaciones", orgId, "documentos"),
      );
      const fallbackSnap = await getDocs(fallbackQ);
      return fallbackSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
  }

  async saveDocumento<T extends object>(orgId: string, data: T) {
    const docRef = await addDoc(
      collection(db, "organizaciones", orgId, "documentos"),
      {
        ...data,
        creadoEn: serverTimestamp(),
      },
    );
    return { id: docRef.id, ...data };
  }

  // --- Sucursales ---
  async listSucursales(orgId: string) {
    const q = query(collection(db, "organizaciones", orgId, "sucursales"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveSucursal<T extends object>(orgId: string, data: T) {
    const docRef = await addDoc(
      collection(db, "organizaciones", orgId, "sucursales"),
      {
        ...data,
        creadoEn: serverTimestamp(),
      },
    );
    return { id: docRef.id, ...data };
  }
}

export const organizacionRepository = new OrganizacionRepository();
