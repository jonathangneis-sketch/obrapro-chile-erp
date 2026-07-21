import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export class ConfiguracionRepository {
  // --- Usuarios (Plataforma) ---
  async listUsuarios(orgId: string) {
    const q = query(
      collection(db, "configuracion_usuarios"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveUsuario(orgId: string, data: any) {
    const docRef = await addDoc(collection(db, "configuracion_usuarios"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  async updateUsuarioEstado(id: string, estado: string) {
    await updateDoc(doc(db, "configuracion_usuarios", id), { estado });
  }

  // --- Parámetros Globales ---
  async getParametros(orgId: string): Promise<any | null> {
    const q = query(
      collection(db, "configuracion_parametros"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return { id: snap.docs[0].id, ...snap.docs[0].data() };
    }
    return null;
  }

  async saveParametros(orgId: string, data: any, docId: string | null) {
    if (docId) {
      // simulate override by addDoc for MVP as stated in original code (though updateDoc makes more sense, keeping original behavior)
      await addDoc(collection(db, "configuracion_parametros"), {
        ...data,
        organizationId: orgId,
        actualizadoEn: serverTimestamp(),
      });
      return docId;
    } else {
      const docRef = await addDoc(collection(db, "configuracion_parametros"), {
        ...data,
        organizationId: orgId,
        creadoEn: serverTimestamp(),
      });
      return docRef.id;
    }
  }

  // --- Integraciones ---
  async listIntegraciones(orgId: string) {
    const snap = await getDocs(
      collection(db, "organizaciones", orgId, "integraciones"),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveIntegracion(orgId: string, integId: string, data: any) {
    const ref = doc(db, "organizaciones", orgId, "integraciones", integId);
    await setDoc(ref, data, { merge: true });
  }
}

export const configuracionRepository = new ConfiguracionRepository();
