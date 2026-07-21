import {
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  query,
  onSnapshot,
  QuerySnapshot,
  DocumentData,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { TareaGantt } from "@/types/programacion";

export class ProgramacionRepository {
  private static getCollectionRef(orgId: string, projectId: string) {
    // OrgId is not needed for the path because proyectos is at the root,
    // but kept for API consistency.
    return collection(db, "proyectos", projectId, "cronograma");
  }

  static async getTareas(
    orgId: string,
    projectId: string,
  ): Promise<TareaGantt[]> {
    const q = query(this.getCollectionRef(orgId, projectId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(
      (doc) => ({ ...doc.data(), id: doc.id }) as TareaGantt,
    );
  }

  static subscribeTareas(
    orgId: string,
    projectId: string,
    callback: (tareas: TareaGantt[]) => void,
  ): () => void {
    const q = query(this.getCollectionRef(orgId, projectId));
    return onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      const tareas = snapshot.docs.map(
        (doc) => ({ ...doc.data(), id: doc.id }) as TareaGantt,
      );
      callback(tareas);
    });
  }

  static async saveTarea(
    orgId: string,
    projectId: string,
    data: TareaGantt,
  ): Promise<void> {
    const docRef = doc(db, "proyectos", projectId, "cronograma", data.id);
    await setDoc(docRef, data, { merge: true });
  }

  static async saveMultiplesTareas(
    orgId: string,
    projectId: string,
    tareas: TareaGantt[],
  ): Promise<void> {
    // In a real scenario we use a batch write here
    await Promise.all(tareas.map((t) => this.saveTarea(orgId, projectId, t)));
  }

  static async deleteTarea(
    orgId: string,
    projectId: string,
    tareaId: string,
  ): Promise<void> {
    const docRef = doc(db, "proyectos", projectId, "cronograma", tareaId);
    await deleteDoc(docRef);
  }
}
