import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, query, orderBy } from "firebase/firestore";

const COLLECTIONS = {
  PROYECTOS: "proyectos"
};

export const projectService = {
  /**
   * Obtiene todos los proyectos (útil para el portafolio)
   */
  async getAllProjects() {
    try {
      const q = query(collection(db, COLLECTIONS.PROYECTOS), orderBy("actualizadoEn", "desc"));
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error("Error fetching projects from Firestore:", error);
      return [];
    }
  },

  /**
   * Obtiene un proyecto completo (DetailedProjectData) desde Firestore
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
   * Guarda o actualiza un proyecto completo en Firestore
   */
  async saveProjectDetails(projectId: string, projectData: Record<string, unknown>) {
    try {
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);
      await setDoc(docRef, {
        ...projectData,
        actualizadoEn: serverTimestamp()
      }, { merge: true });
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
      await setDoc(docRef, {
        gas_v3: gasData,
        actualizadoEn: serverTimestamp()
      }, { merge: true });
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
      await setDoc(docRef, {
        termico_v1: thermalData,
        actualizadoEn: serverTimestamp()
      }, { merge: true });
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
    snapshot: { electrico?: unknown, gas?: unknown, termico?: unknown, geometrico?: unknown }
  ) {
    try {
      // Usamos importación dinámica de writeBatch por si no está en el scope superior (aunque setDoc sí está)
      const { writeBatch } = await import("firebase/firestore");
      const batch = writeBatch(db);
      const docRef = doc(db, COLLECTIONS.PROYECTOS, projectId);
      
      const payload: Record<string, unknown> = { actualizadoEn: serverTimestamp() };
      
      if (snapshot.electrico) payload.electrico_v1 = snapshot.electrico;
      if (snapshot.gas) payload.gas_v3 = snapshot.gas;
      if (snapshot.termico) payload.termico_v1 = snapshot.termico;
      if (snapshot.geometrico) payload.geometrico_v1 = snapshot.geometrico;

      batch.set(docRef, payload, { merge: true });
      
      // Podríamos agregar auditoría atómica aquí mismo en el batch
      const auditRef = doc(collection(db, `proyectos/${projectId}/audit_logs`));
      batch.set(auditRef, {
        action: "PROJECT_SNAPSHOT",
        specialties: Object.keys(snapshot).filter(k => (snapshot as Record<string, unknown>)[k]),
        timestamp: serverTimestamp()
      });

      await batch.commit();
      return true;
    } catch (error) {
      console.error("Error saving project snapshot to Firestore:", error);
      throw error;
    }
  }
};
