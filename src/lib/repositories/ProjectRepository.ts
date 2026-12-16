import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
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
   *
   * Con `organizationId` la consulta lleva SIEMPRE el filtro de organización:
   * firestore.rules solo deja listar `proyectos` si la consulta lo trae; sin él
   * Firestore rechaza la consulta entera (permiso denegado) y la pantalla se
   * queda vacía. Sin `organizationId` se conserva el comportamiento anterior.
   */
  async listByUserId(
    userId: string,
    organizationId?: string,
  ): Promise<ProjectRecord[]> {
    const q = query(
      collection(db, COLLECTION),
      where("userId", "==", userId),
      ...(organizationId ? [where("organizationId", "==", organizationId)] : []),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProjectRecord);
  }

  /**
   * Proyectos del usuario para la búsqueda global. `organizationId` es
   * obligatorio en la práctica (ver listByUserId): sin él las reglas rechazan
   * la consulta.
   */
  async searchByUserId(
    userId: string,
    maxResults = 20,
    organizationId?: string,
  ): Promise<ProjectRecord[]> {
    const q = query(
      collection(db, COLLECTION),
      where("userId", "==", userId),
      ...(organizationId ? [where("organizationId", "==", organizationId)] : []),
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
   * @deprecated La creación de proyectos NO se hace desde este repositorio.
   * Usar el endpoint POST /api/projects, que aplica el límite de plan
   * server-side (la pantalla "Nuevo proyecto" ya lo hace así).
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
