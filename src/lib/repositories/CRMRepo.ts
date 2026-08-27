import { collection, query, where, getDocs, doc, getDoc, setDoc, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { createDocument, updateDocument, getContextFromCurrentUser } from "./base";
import { PropuestaComercial } from "@/lib/domain/crm/models";
import type { OportunidadComercial, EtapaPipeline } from "@/types/crm";

const PROPUESTAS_COLLECTION = "propuestasComerciales";
const OPORTUNIDADES_COLLECTION = "oportunidadesComerciales";

// ─── Propuestas Comerciales ────────────────────────────────────────────────

export class CRMRepository {
  // ── Propuestas ──────────────────────────────────────────────────────────

  static async getAllPropuestas(): Promise<PropuestaComercial[]> {
    const context = await getContextFromCurrentUser();
    const q = query(
      collection(db, PROPUESTAS_COLLECTION),
      where("organizationId", "==", context.organizationId),
      orderBy("creadoEn", "desc"),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as PropuestaComercial));
  }

  static async getPropuestaById(id: string): Promise<PropuestaComercial | null> {
    const context = await getContextFromCurrentUser();
    const docRef = doc(db, PROPUESTAS_COLLECTION, id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return null;

    const data = docSnap.data() as PropuestaComercial;
    if (data.organizationId !== context.organizationId) throw new Error("Acceso denegado");

    return { ...data, id: docSnap.id };
  }

  static async createPropuesta(
    data: Omit<PropuestaComercial, "id" | "organizationId" | "creadoEn" | "actualizadoEn">,
  ): Promise<string> {
    const result = await createDocument<PropuestaComercial>(PROPUESTAS_COLLECTION, {
      ...data,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    } as any);
    return result.id;
  }

  static async updatePropuesta(
    id: string,
    data: Partial<Omit<PropuestaComercial, "id" | "organizationId" | "creadoEn">>,
  ): Promise<void> {
    await updateDocument<PropuestaComercial>(PROPUESTAS_COLLECTION, id, {
      ...data,
      actualizadoEn: new Date().toISOString(),
    });
  }

  // ── Oportunidades Comerciales (Pipeline CRM) ───────────────────────────

  static async getOportunidades(organizationId: string): Promise<OportunidadComercial[]> {
    const q = query(
      collection(db, OPORTUNIDADES_COLLECTION),
      where("organizationId", "==", organizationId),
      orderBy("creadoEn", "desc"),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as OportunidadComercial));
  }

  static async saveOportunidad(
    organizationId: string,
    oportunidad: OportunidadComercial,
  ): Promise<void> {
    const docRef = doc(db, OPORTUNIDADES_COLLECTION, oportunidad.id);
    await setDoc(docRef, { ...oportunidad, organizationId }, { merge: true });
  }

  static async updateOportunidadEtapa(id: string, etapa: EtapaPipeline): Promise<void> {
    await updateDocument<OportunidadComercial>(OPORTUNIDADES_COLLECTION, id, {
      etapaActual: etapa,
      actualizadoEn: Date.now(),
    });
  }
}
