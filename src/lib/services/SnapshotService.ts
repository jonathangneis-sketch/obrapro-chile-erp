/**
 * SnapshotService — Versionado inmutable de proyectos
 * ============================================================================
 * FASE 1: Eliminados fallbacks mutantes a localStorage.
 *
 * Regla: Si Firestore falla, la operación falla de forma controlada y visible.
 * No se crean "snapshots fantasmas" que solo existen en la máquina local y
 * colisionan con otros dispositivos o pestañas del mismo usuario.
 *
 * @contract
 *   - createSnapshot: escribe en Firestore o lanza SnapshotWriteError.
 *   - getProjectHistory: lee de Firestore o retorna [] con log de error.
 *     NUNCA lee localStorage.
 */

import {
  doc,
  setDoc,
  collection,
  query,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

/** Error tipado para fallas de escritura en Firestore. */
export class SnapshotWriteError extends Error {
  constructor(cause: unknown) {
    super("No se pudo guardar el snapshot en la nube. Verifica tu conexión.");
    this.name = "SnapshotWriteError";
    this.cause = cause;
  }
}

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  timestamp: string;
  versionLabel: string;
  data: unknown;
  createdBy: string;
  hash: string; // Integrity hash
}

export class SnapshotService {
  /**
   * Crea un nuevo snapshot del proyecto en Firestore.
   * @throws {SnapshotWriteError} si Firestore no está disponible.
   */
  static async createSnapshot(
    projectId: string,
    data: unknown,
    label: string,
    userId: string,
  ): Promise<string> {
    const snapshotId = `snap_${Date.now()}`;
    const timestamp = new Date().toISOString();

    // Simple hash for integrity verification
    const hash = btoa(JSON.stringify(data)).substring(0, 32);

    const snapshot: ProjectSnapshot = {
      id: snapshotId,
      projectId,
      timestamp,
      versionLabel: label,
      data,
      createdBy: userId,
      hash,
    };

    try {
      const snapRef = doc(db, "proyectos", projectId, "snapshots", snapshotId);
      await setDoc(snapRef, snapshot);
      return snapshotId;
    } catch (error) {
      // FASE 1: Sin fallback a localStorage. El error sube al caller
      // para mostrarse al usuario de forma controlada.
      throw new SnapshotWriteError(error);
    }
  }

  /**
   * Obtiene el historial de snapshots del proyecto desde Firestore.
   * Retorna [] si la consulta falla — no lee localStorage.
   */
  static async getProjectHistory(
    projectId: string,
  ): Promise<ProjectSnapshot[]> {
    try {
      const q = query(
        collection(db, "proyectos", projectId, "snapshots"),
        orderBy("timestamp", "desc"),
        limit(50),
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map((d) => d.data() as ProjectSnapshot);
    } catch (error) {
      // FASE 1: Sin fallback a localStorage. Log + lista vacía.
      // El caller debe tratar [] como "historial no disponible".
      console.error("[SnapshotService] Error al obtener historial:", error);
      return [];
    }
  }
}
