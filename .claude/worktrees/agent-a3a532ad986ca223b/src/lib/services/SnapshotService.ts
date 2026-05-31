"use client";

import { doc, setDoc, collection, query, getDocs, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";

/**
 * SnapshotService: Manages immutable point-in-time copies of project data.
 * Used for budget versioning, recovery, and audit trails.
 */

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
   * Creates a new snapshot of a project
   */
  static async createSnapshot(projectId: string, data: unknown, label: string, userId: string): Promise<string> {
    const snapshotId = `snap_${Date.now()}`;
    const timestamp = new Date().toISOString();
    
    // Simple hash for integrity simulation
    const hash = btoa(JSON.stringify(data)).substring(0, 32);

    const snapshot: ProjectSnapshot = {
      id: snapshotId,
      projectId,
      timestamp,
      versionLabel: label,
      data,
      createdBy: userId,
      hash
    };

    try {
      // In production, this goes to a 'snapshots' subcollection or dedicated collection
      const snapRef = doc(db, "proyectos", projectId, "snapshots", snapshotId);
      await setDoc(snapRef, snapshot);
      return snapshotId;
    } catch (error) {
      console.error("Error creating snapshot:", error);
      // Fallback to localStorage if Firestore fails (guest mode)
      const localKey = `snapshots_${projectId}`;
      const localSnaps = JSON.parse(localStorage.getItem(localKey) || "[]");
      localSnaps.push(snapshot);
      localStorage.setItem(localKey, JSON.stringify(localSnaps));
      return snapshotId;
    }
  }

  /**
   * Retrieves the history of snapshots for a project
   */
  static async getProjectHistory(projectId: string): Promise<ProjectSnapshot[]> {
    try {
      const q = query(
        collection(db, "proyectos", projectId, "snapshots"),
        orderBy("timestamp", "desc"),
        limit(50)
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => doc.data() as ProjectSnapshot);
    } catch {
      // Fallback
      const localKey = `snapshots_${projectId}`;
      return JSON.parse(localStorage.getItem(localKey) || "[]").reverse();
    }
  }
}
