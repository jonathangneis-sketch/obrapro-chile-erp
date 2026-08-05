import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  serverTimestamp,
  orderBy,
  limit,
  runTransaction,
} from "firebase/firestore";
import { Resource } from "@/types/apu";

/**
 * @deprecated-path organizaciones/{orgId}/recursos
 *
 * Ruta actual: subcolección anidada `organizaciones/{orgId}/recursos`.
 * Ruta canónica futura: colección plana `recursos/` con campo `organizationId`
 * (mismo patrón que `trabajadores/` y `asistencia_diaria/`).
 *
 * Migración bloqueada por backfill de datos en producción — NO cambiar la
 * ruta sin ejecutar primero el script de migración.
 * Registrado en DATA_MODEL.md §Deuda estructural (ago-2026).
 */
export class ResourceRepository {
  private getCollectionRef(organizationId: string) {
    return collection(db, `organizaciones/${organizationId}/recursos`);
  }

  private getDocRef(organizationId: string, id: string) {
    return doc(db, `organizaciones/${organizationId}/recursos`, id);
  }

  /**
   * Obtiene los recursos ACTIVOS de una Organización.
   * Por defecto preparamos paginación (limit) para futuro.
   */
  async listActiveByOrganization(
    organizationId: string,
    limitCount: number = 100,
  ): Promise<Resource[]> {
    const q = query(
      this.getCollectionRef(organizationId),
      where("activo", "==", true),
      orderBy("actualizadoEn", "desc"),
      limit(limitCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Resource);
  }

  /**
   * Obtiene los recursos INACTIVOS de una Organización.
   */
  async listInactiveByOrganization(
    organizationId: string,
    limitCount: number = 100,
  ): Promise<Resource[]> {
    const q = query(
      this.getCollectionRef(organizationId),
      where("activo", "==", false),
      orderBy("actualizadoEn", "desc"),
      limit(limitCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Resource);
  }

  /**
   * Obtiene un recurso específico por ID
   */
  async getById(organizationId: string, id: string): Promise<Resource | null> {
    const docRef = this.getDocRef(organizationId, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as Resource;
  }

  /**
   * Crea un nuevo recurso
   */
  async create(resource: Resource): Promise<void> {
    const docRef = this.getDocRef(resource.organizationId, resource.id);
    await setDoc(docRef, {
      ...resource,
      actualizadoEn: serverTimestamp(),
    });
  }

  /**
   * Actualiza un recurso existente
   */
  async update(
    organizationId: string,
    id: string,
    updates: Partial<Resource>,
  ): Promise<void> {
    const docRef = this.getDocRef(organizationId, id);
    await updateDoc(docRef, {
      ...updates,
      actualizadoEn: serverTimestamp(),
    });
  }

  /**
   * Genera un código secuencial de forma TRANSACCIONAL para evitar condiciones de carrera.
   * Utiliza el documento /organizaciones/{organizationId}/counters/resources
   */
  async getNextCode(
    organizationId: string,
    categoria: string,
  ): Promise<string> {
    const counterRef = doc(
      db,
      "organizaciones",
      organizationId,
      "counters",
      "resources",
    );

    // Mapeo de categoría a la propiedad del contador
    let field = "";
    let prefix = "";
    if (categoria === "MATERIAL") {
      field = "materiales";
      prefix = "MAT";
    } else if (categoria === "MANO_OBRA") {
      field = "manoObra";
      prefix = "MO";
    } else if (categoria === "EQUIPO") {
      field = "equipos";
      prefix = "EQ";
    } else {
      field = "subcontratos";
      prefix = "SUB";
    }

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

    return `${prefix}-${nextCount.toString().padStart(4, "0")}`;
  }
}
