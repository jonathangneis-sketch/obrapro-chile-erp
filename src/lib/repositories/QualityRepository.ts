import { db } from "../firebase";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
  orderBy,
  updateDoc,
  doc,
} from "firebase/firestore";

export class QualityRepository {
  static async getChecklists(orgId: string, projectId: string) {
    const q = query(
      collection(db, "quality_checklists"),
      where("proyectoId", "==", projectId),
      where("organizationId", "==", orgId),
      orderBy("creadoEn", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  static async addChecklist(data: any) {
    const docRef = await addDoc(collection(db, "quality_checklists"), {
      ...data,
      _ts: serverTimestamp(),
    });
    return docRef;
  }

  static async updateChecklist(id: string, data: any) {
    await updateDoc(doc(db, "quality_checklists", id), {
      ...data,
      _ts: serverTimestamp(),
    });
  }
}
