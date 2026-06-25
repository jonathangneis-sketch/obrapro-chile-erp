import { collection, doc, setDoc, getDocs, deleteDoc, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { TareaGantt } from "@/types/programacion";

export class ProgramacionRepository {
  private static getCollectionRef(orgId: string, projectId: string) {
    return collection(db, "organizaciones", orgId, "proyectos", projectId, "programacion_tareas");
  }

  static async getTareas(orgId: string, projectId: string): Promise<TareaGantt[]> {
    const q = query(this.getCollectionRef(orgId, projectId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as TareaGantt);
  }

  static async saveTarea(orgId: string, projectId: string, data: TareaGantt): Promise<void> {
    const docRef = doc(db, "organizaciones", orgId, "proyectos", projectId, "programacion_tareas", data.id);
    await setDoc(docRef, data, { merge: true });
  }

  static async saveMultiplesTareas(orgId: string, projectId: string, tareas: TareaGantt[]): Promise<void> {
    // In a real scenario we use a batch write here
    await Promise.all(tareas.map(t => this.saveTarea(orgId, projectId, t)));
  }

  static async deleteTarea(orgId: string, projectId: string, tareaId: string): Promise<void> {
    const docRef = doc(db, "organizaciones", orgId, "proyectos", projectId, "programacion_tareas", tareaId);
    await deleteDoc(docRef);
  }
}
