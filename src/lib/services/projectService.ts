import { auth, db } from "@/lib/firebase";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  writeBatch,
} from "firebase/firestore";
import {
  ProjectRepository,
  ProjectRecord,
} from "@/lib/repositories/ProjectRepository";
import type { Project } from "@/types";

const COLLECTIONS = {
  PROYECTOS: "proyectos",
};

/**
 * Campos protegidos por las Firestore Rules (firestore.rules):
 * intentar modificarlos en un update hace que la regla `isNotUpdating('userId')`
 * rechace la escritura COMPLETA de forma silenciosa. Se eliminan defensivamente
 * de todo payload de actualización.
 */
const PROTECTED_FIELDS = [
  "userId",
  "organizationId",
  "id",
  "creadoEn",
] as const;

type ProjectUpdatePayload = Partial<
  Omit<Project, "userId" | "id" | "creadoEn">
>;

function stripProtectedFields<T extends Record<string, unknown>>(
  payload: T,
): Record<string, unknown> {
  const clean: Record<string, unknown> = { ...payload };
  for (const field of PROTECTED_FIELDS) {
    delete clean[field];
  }
  return clean;
}

const projectRepo = new ProjectRepository();

/**
 * Contrato de tenancy (Fase 1 · Paso 2 — multi-tenant por organización):
 *   - Toda lectura de listas filtra por `organizationId` (vía canónica).
 *   - `organizationId` se estampa en la creación y es inmutable (rules v2).
 *   - `userId` queda como puente legado SOLO de lectura hasta el backfill
 *     (Paso 4); el código nuevo no debe depender de él.
 */
export const projectService = {
  /**
   * Lista los proyectos de la organización (portafolio).
   * Incluye puente legado: documentos pre-backfill (solo userId) se listan
   * mientras el Paso 4 no se complete, sin duplicar los ya migrados.
   * Cada consulta maneja su propio error: si una falla se registra y se
   * conservan los resultados de la otra (un puente legado roto no debe vaciar
   * el portafolio real de la organización).
   */
  async listByOrganization(
    organizationId: string,
    legacyUserId?: string,
  ): Promise<ProjectRecord[]> {
    if (!organizationId) {
      console.error(
        "projectService.listByOrganization: organizationId requerido — query no acotada prohibida por las rules.",
      );
      return [];
    }
    let propios: ProjectRecord[] = [];
    try {
      propios = await projectRepo.listByOrganization(organizationId);
    } catch (error) {
      console.error("Error fetching projects from Firestore:", error);
    }
    if (!legacyUserId) return propios;
    // Puente legado [DEPRECATED→Paso 4]: docs aún sin organizationId
    try {
      const legados = await projectRepo.listByUserId(legacyUserId, organizationId);
      const ids = new Set(propios.map((p) => p.id));
      return [
        ...propios,
        ...legados.filter((p) => !ids.has(p.id) && !p.organizationId),
      ];
    } catch (error) {
      console.error(
        "Error fetching legacy (userId bridge) projects from Firestore:",
        error,
      );
      return propios;
    }
  },

  /**
   * @deprecated Puente legado (muere en Paso 4 — backfill). Usar
   * listByOrganization(sesion.organizationId, uid).
   */
  async listByUser(
    userId: string,
    organizationId?: string,
  ): Promise<ProjectRecord[]> {
    if (!userId) {
      console.error(
        "projectService.listByUser: userId requerido — query no acotada prohibida por las rules.",
      );
      return [];
    }
    try {
      return await projectRepo.listByUserId(userId, organizationId);
    } catch (error) {
      console.error("Error fetching projects from Firestore:", error);
      return [];
    }
  },

  /**
   * Obtiene un proyecto completo (DetailedProjectData) desde Firestore.
   * La autorización la aplican las Firestore Rules (owner-only read).
   */
  async getProjectDetails(projectId: string) {
    try {
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() };
      }
      return null;
    } catch (error) {
      console.error("Error fetching project details from Firestore:", error);
      return null;
    }
  },

  /**
   * Guarda o actualiza campos de un proyecto existente.
   * Los campos protegidos (userId, creadoEn) se eliminan del payload:
   * incluirlos haría que las rules rechacen toda la escritura.
   */
  async saveProjectDetails(
    projectId: string,
    projectData: ProjectUpdatePayload,
  ) {
    try {
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);
      await setDoc(
        docRef,
        {
          ...stripProtectedFields(projectData as Record<string, unknown>),
          actualizadoEn: serverTimestamp(),
        },
        { merge: true },
      );
      return true;
    } catch (error) {
      console.error("Error saving project details to Firestore:", error);
      throw error;
    }
  },

  /**
   * Específico: Guardar solo la data de la especialidad de Gas
   */
  async saveGasData(projectId: string, gasData: unknown) {
    try {
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);
      await setDoc(
        docRef,
        {
          gas_v3: gasData,
          actualizadoEn: serverTimestamp(),
        },
        { merge: true },
      );
      return true;
    } catch (error) {
      console.error("Error saving Gas data to Firestore:", error);
      throw error;
    }
  },

  /**
   * Específico: Guardar solo la data de la especialidad Térmica
   */
  async saveThermalData(projectId: string, thermalData: unknown) {
    try {
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);
      await setDoc(
        docRef,
        {
          termico_v1: thermalData,
          actualizadoEn: serverTimestamp(),
        },
        { merge: true },
      );
      return true;
    } catch (error) {
      console.error("Error saving Thermal data to Firestore:", error);
      throw error;
    }
  },

  /**
   * Snapshot Atómico: Guarda el estado de múltiples especialidades
   * en un único writeBatch, asegurando consistencia referencial.
   */
  async saveProjectSnapshot(
    projectId: string,
    snapshot: {
      electrico?: unknown;
      gas?: unknown;
      termico?: unknown;
      geometrico?: unknown;
    },
  ) {
    try {
      const batch = writeBatch(db);
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);

      const payload: Record<string, unknown> = {
        actualizadoEn: serverTimestamp(),
      };

      if (snapshot.electrico) payload.electrico_v1 = snapshot.electrico;
      if (snapshot.gas) payload.gas_v3 = snapshot.gas;
      if (snapshot.termico) payload.termico_v1 = snapshot.termico;
      if (snapshot.geometrico) payload.geometrico_v1 = snapshot.geometrico;

      batch.set(docRef, payload, { merge: true });

      // Auditoría atómica en el mismo batch
      const auditRef = doc(collection(db, `proyectos/${projectId}/audit_logs`));
      batch.set(auditRef, {
        action: "PROJECT_SNAPSHOT",
        specialties: Object.keys(snapshot).filter(
          (k) => (snapshot as Record<string, unknown>)[k],
        ),
        // La regla exige que cada entrada quede firmada por quien la escribe.
        userId: auth?.currentUser?.uid ?? "",
        timestamp: serverTimestamp(),
      });

      await batch.commit();
      return true;
    } catch (error) {
      console.error("Error saving project snapshot to Firestore:", error);
      throw error;
    }
  },
};
