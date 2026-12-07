import { collection, doc, addDoc, updateDoc, getDoc, getDocs, query, where, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { CPHSRegistro, CPHSActa } from "@/types/rrhh/compliance";

export class CPHSRepo {
  private static REGISTROS_COL = "cphs_registro";
  private static ACTAS_COL = "cphs_actas";

  // ==========================================
  // REGISTRO Y MIEMBROS
  // ==========================================
  
  static async createCPHSRegistro(orgId: string, data: Partial<CPHSRegistro>): Promise<string> {
    const docRef = await addDoc(collection(db, this.REGISTROS_COL), {
      ...data,
      organizationId: orgId, // ← aislamiento de tenant (campo que exigen las reglas)
      organizacionId: orgId, // grafía heredada del tipo CPHSRegistro
      fechaConstitucion: serverTimestamp(),
      estado: 'vigente'
    });
    return docRef.id;
  }

  static async getCPHSActivos(orgId: string): Promise<CPHSRegistro[]> {
    const q = query(
      collection(db, this.REGISTROS_COL), 
      where("organizationId", "==", orgId),
      where("estado", "==", "vigente")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CPHSRegistro));
  }

  static async updateMiembroCurso(
    cphsId: string,
    miembroId: string,
    cursoData: Partial<CPHSRegistro["miembros"][number]["cursoPrevencion"]>,
  ): Promise<void> {
    const docRef = doc(db, this.REGISTROS_COL, cphsId);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return;

    const data = snapshot.data() as CPHSRegistro;
    const miembros = data.miembros.map(m => {
      if (m.id === miembroId) {
        return { ...m, cursoPrevencion: { ...m.cursoPrevencion, ...cursoData } };
      }
      return m;
    });

    await updateDoc(docRef, { miembros });
  }

  // ==========================================
  // ACTAS MENSUALES
  // ==========================================

  static async createActa(cphsId: string, acta: Partial<CPHSActa>): Promise<string> {
    const docRef = await addDoc(collection(db, this.ACTAS_COL), {
      ...acta,
      cphsId,
      fechaReunion: serverTimestamp(),
    });
    return docRef.id;
  }

  static async saveActaPDF(actaId: string, pdfUrl: string, hash: string): Promise<void> {
    const docRef = doc(db, this.ACTAS_COL, actaId);
    await updateDoc(docRef, {
      actaPdfUrl: pdfUrl,
      hashActa: hash
    });
  }

  static async getActasPorCPHS(cphsId: string): Promise<CPHSActa[]> {
    const q = query(collection(db, this.ACTAS_COL), where("cphsId", "==", cphsId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CPHSActa));
  }
}
