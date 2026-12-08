import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  createDocument,
  updateDocument,
  deleteDocument,
  getContextFromCurrentUser,
} from "./base";
import { Proyecto } from "@/lib/domain/proyectos/models";
import { sinUndefined } from "@/lib/utils/firestoreData";

const COLLECTION_NAME = "proyectos";

export class ProyectoRepository {
  /**
   * Obtiene todos los proyectos de la organización actual.
   * Multi-tenancy garantizado por el SecurityContext.
   */
  static async getAll(): Promise<Proyecto[]> {
    const context = await getContextFromCurrentUser();
    // Nota: no usamos orderBy junto con where para evitar requerir índice
    // compuesto en Firestore. Ordenamos en memoria.
    const q = query(
      collection(db, COLLECTION_NAME),
      where("organizationId", "==", context.organizationId),
    );
    const snapshot = await getDocs(q);
    const results = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Proyecto));
    return results.sort((a, b) => {
      const aDate = a.creadoEn ? new Date(a.creadoEn as string).getTime() : 0;
      const bDate = b.creadoEn ? new Date(b.creadoEn as string).getTime() : 0;
      return bDate - aDate;
    });
  }

  /**
   * Obtiene los proyectos filtrados por estado.
   */
  static async getByEstado(estados: Proyecto["estado"][]): Promise<Proyecto[]> {
    const context = await getContextFromCurrentUser();
    const q = query(
      collection(db, COLLECTION_NAME),
      where("organizationId", "==", context.organizationId),
      where("estado", "in", estados),
    );
    const snapshot = await getDocs(q);
    const results = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Proyecto));
    return results.sort((a, b) => {
      const aDate = a.creadoEn ? new Date(a.creadoEn as string).getTime() : 0;
      const bDate = b.creadoEn ? new Date(b.creadoEn as string).getTime() : 0;
      return bDate - aDate;
    });
  }

  static async getById(id: string): Promise<Proyecto | null> {
    const context = await getContextFromCurrentUser();
    const docRef = doc(db, COLLECTION_NAME, id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return null;

    const data = docSnap.data() as Proyecto;

    // Validar Multi-Tenancy
    if (data.organizationId !== context.organizationId) {
      throw new Error("Acceso denegado al proyecto");
    }

    return { ...data, id: docSnap.id };
  }

  static async create(
    data: Omit<Proyecto, "id" | "organizationId" | "creadoEn" | "actualizadoEn">,
  ): Promise<string> {
    const now = new Date().toISOString();
    // createDocument añade organizationId, createdAt, updatedAt internamente.
    // Pasamos creadoEn/actualizadoEn como campos de dominio explícitos.
     
    // Firestore rechaza `undefined`: los opcionales vacíos se descartan.
    // OJO: la UI "Nuevo proyecto" NO usa este método — crea por POST /api/projects
    // para que se aplique el límite de plan. Este queda para usos internos.
    const result = await createDocument<Proyecto>(
      COLLECTION_NAME,
      sinUndefined({
        ...data,
        creadoEn: now,
        actualizadoEn: now,
      }) as Omit<Proyecto, "organizationId" | "createdAt" | "updatedAt">,
    );
    return result.id;
  }

  static async update(
    id: string,
    data: Partial<Omit<Proyecto, "id" | "organizationId" | "creadoEn">>,
  ): Promise<void> {
    await updateDocument<Proyecto>(COLLECTION_NAME, id, sinUndefined({
      ...data,
      actualizadoEn: new Date().toISOString(),
    }));
  }

  static async delete(id: string): Promise<void> {
    await deleteDocument(COLLECTION_NAME, id);
  }
}
