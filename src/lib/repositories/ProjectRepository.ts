import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";

const COLLECTION = "proyectos";

export interface ProjectRecord {
  id: string;
  nombre: string;
  /**
   * Tenancy canónica (Fase 1 · Paso 2). Toda lectura de listas filtra por
   * este campo; se estampa en la creación y es inmutable (rules v2).
   */
  organizationId: string;
  /**
   * @deprecated Puente legado (muere en Paso 4 — backfill). Solo presente
   * en documentos pre-migración; el código nuevo no debe depender de él.
   */
  userId?: string;
  [key: string]: unknown;
}

export class ProjectRepository {
  /** Lista los proyectos de una organización (vía canónica). */
  async listByOrganization(organizationId: string): Promise<ProjectRecord[]> {
    const q = query(
      collection(db, COLLECTION),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProjectRecord);
  }

  /**
   * @deprecated Puente legado para documentos sin backfill (muere en Paso 4).
   * Usar listByOrganization.
   */
  async listByUserId(userId: string): Promise<ProjectRecord[]> {
    const q = query(collection(db, COLLECTION), where("userId", "==", userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProjectRecord);
  }

  async searchByUserId(
    userId: string,
    maxResults = 20,
  ): Promise<ProjectRecord[]> {
    const q = query(
      collection(db, COLLECTION),
      where("userId", "==", userId),
      limit(maxResults),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProjectRecord);
  }

  async getById(id: string): Promise<ProjectRecord | null> {
    const snap = await getDoc(doc(db, COLLECTION, id));
    return snap.exists()
      ? ({ id: snap.id, ...snap.data() } as ProjectRecord)
      : null;
  }

  /**
   * @deprecated La creación de proyectos NO se hace desde el cliente. Las
   * Firestore Rules deniegan `create` en `proyectos` (límite de plan). Usar el
   * endpoint POST /api/projects, que aplica el enforcement server-side.
   */
  async create(_data: Omit<ProjectRecord, "id">): Promise<string> {
    void _data;
    throw new Error(
      "ProjectRepository.create está deshabilitado: crea proyectos vía POST /api/projects (enforcement de plan).",
    );
  }

  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION, id));
  }
}
