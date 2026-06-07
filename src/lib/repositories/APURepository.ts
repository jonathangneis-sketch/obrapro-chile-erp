import { db } from "../firebase";
import { collection, doc, getDoc, getDocs, query, where, setDoc, updateDoc, serverTimestamp, orderBy, limit } from "firebase/firestore";
import { APU } from "@/types/apu";

const COLLECTION_NAME = "apus";

export class APURepository {
  
  /**
   * Obtiene un APU por su ID
   */
  async getById(id: string): Promise<APU | null> {
    const docRef = doc(db, COLLECTION_NAME, id);
    const snap = await getDoc(docRef);
    return snap.exists() ? (snap.data() as APU) : null;
  }

  /**
   * Obtiene todos los APUs de un Tenant
   */
  async listByTenant(tenantId: string): Promise<APU[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("tenantId", "==", tenantId),
      orderBy("actualizadoEn", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as APU);
  }

  /**
   * Crea un nuevo APU
   */
  async create(apu: APU): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, apu.id);
    await setDoc(docRef, {
      ...apu,
      creadoEn: serverTimestamp(),
      actualizadoEn: serverTimestamp()
    });
  }

  /**
   * Actualiza un APU existente
   */
  async update(id: string, updates: Partial<APU>): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
      ...updates,
      actualizadoEn: serverTimestamp()
    });
  }

  /**
   * Verifica si un recurso está siendo utilizado en algún APU (via index recursosIds)
   */
  async isResourceUsed(recursoId: string): Promise<boolean> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("recursosIds", "array-contains", recursoId)
    );
    // Limit to 1, we just need to know if ANY exists
    const snap = await getDocs(query(q, limit(1)));
    return !snap.empty;
  }
}
