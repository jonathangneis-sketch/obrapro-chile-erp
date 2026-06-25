import { collection, doc, setDoc, getDocs, deleteDoc, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { OportunidadComercial } from "@/types/crm";

export class CRMRepository {
  private static getCollectionRef(orgId: string) {
    return collection(db, "organizaciones", orgId, "crm_oportunidades");
  }

  static async getOportunidades(orgId: string): Promise<OportunidadComercial[]> {
    const q = query(this.getCollectionRef(orgId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as OportunidadComercial);
  }

  static async saveOportunidad(orgId: string, data: OportunidadComercial): Promise<void> {
    const docRef = doc(db, "organizaciones", orgId, "crm_oportunidades", data.id);
    await setDoc(docRef, data, { merge: true });
  }

  static async deleteOportunidad(orgId: string, opId: string): Promise<void> {
    const docRef = doc(db, "organizaciones", orgId, "crm_oportunidades", opId);
    await deleteDoc(docRef);
  }
}
