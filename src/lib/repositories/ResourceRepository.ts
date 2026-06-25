import { db } from "../firebase";
import { collection, doc, getDoc, getDocs, query, where, setDoc, updateDoc, serverTimestamp, orderBy, limit, runTransaction } from "firebase/firestore";
import { Resource } from "@/types/apu";

const COLLECTION_NAME = "recursos";

export class ResourceRepository {
  
  /**
   * Obtiene los recursos ACTIVOS de un Tenant.
   * Por defecto preparamos paginación (limit) para futuro.
   */
  async listActiveByTenant(tenantId: string, limitCount: number = 100): Promise<Resource[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("tenantId", "==", tenantId),
      where("activo", "==", true),
      orderBy("actualizadoEn", "desc"),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Resource);
  }

  /**
   * Obtiene los recursos INACTIVOS de un Tenant.
   */
  async listInactiveByTenant(tenantId: string, limitCount: number = 100): Promise<Resource[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("tenantId", "==", tenantId),
      where("activo", "==", false),
      orderBy("actualizadoEn", "desc"),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Resource);
  }

  /**
   * Obtiene un recurso específico por ID
   */
  async getById(id: string): Promise<Resource | null> {
    const docRef = doc(db, COLLECTION_NAME, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as Resource;
  }

  /**
   * Crea un nuevo recurso
   */
  async create(resource: Resource): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, resource.id);
    await setDoc(docRef, {
      ...resource,
      actualizadoEn: serverTimestamp()
    });
  }

  /**
   * Actualiza un recurso existente
   */
  async update(id: string, updates: Partial<Resource>): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
      ...updates,
      actualizadoEn: serverTimestamp()
    });
  }

  /**
   * Genera un código secuencial de forma TRANSACCIONAL para evitar condiciones de carrera.
   * Utiliza el documento /tenants/{tenantId}/counters/resources
   */
  async getNextCode(tenantId: string, categoria: string): Promise<string> {
    const counterRef = doc(db, "tenants", tenantId, "counters", "resources");
    
    // Mapeo de categoría a la propiedad del contador
    let field = "";
    let prefix = "";
    if (categoria === "MATERIAL") { field = "materiales"; prefix = "MAT"; }
    else if (categoria === "MANO_OBRA") { field = "manoObra"; prefix = "MO"; }
    else if (categoria === "EQUIPO") { field = "equipos"; prefix = "EQ"; }
    else { field = "subcontratos"; prefix = "SUB"; }

    const nextCount = await runTransaction(db, async (transaction) => {
      const counterDoc = await transaction.get(counterRef);
      let currentCount = 0;

      if (!counterDoc.exists()) {
        // Inicializar documento si no existe
        transaction.set(counterRef, { [field]: 1 }, { merge: true });
        currentCount = 1;
      } else {
        currentCount = (counterDoc.data()[field] || 0) + 1;
        transaction.update(counterRef, { [field]: currentCount });
      }

      return currentCount;
    });

    return `${prefix}-${nextCount.toString().padStart(4, '0')}`;
  }
}
