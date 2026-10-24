import {
  collection,
  collectionGroup,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../firebase";

/** Forma mínima de un doc de `proyectos` tal como lo leen los widgets de
 * dashboard/programación — no es la entidad completa (ver ProjectRecord),
 * solo los campos que estas vistas realmente consumen. */
export interface DashboardProyectoDoc {
  id: string;
  nombre?: string;
  estado?: string;
  fase?: string;
  presupuesto?: number;
  presupuestoTotal?: number;
  avance?: number;
  fechaInicio?: string;
  fechaTermino?: string;
}

export class DashboardRepository {
  static async getDashboardProyectos<T = Record<string, unknown>>(
    organizationId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "proyectos"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as T & { id: string },
    );
  }

  static async getUltimosPartesDiarios(organizationId: string) {
    try {
      const q = query(
        collectionGroup(db, "partes_diarios"),
        where("organizationId", "==", organizationId),
        orderBy("fecha", "desc"),
        limit(200),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data());
    } catch (partesErr) {
      console.warn(
        "[DashboardRepository] Índice construyéndose, usando fallback sin ordenar:",
        partesErr,
      );
      const fallbackQ = query(
        collectionGroup(db, "partes_diarios"),
        where("organizationId", "==", organizationId),
        limit(200),
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs.map((d) => d.data());
    }
  }

  static async getApusVigentes(organizationId: string) {
    const q = query(
      collection(db, "apus"),
      where("organizationId", "==", organizationId),
      where("estado", "==", "VIGENTE"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  }

  static async getFinanzasFacturacion<T = Record<string, unknown>>(
    organizationId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "finanzas_facturacion"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as T & { id: string },
    );
  }

  static async getRdis<T = Record<string, unknown>>(
    organizationId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "rdis"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as T & { id: string },
    );
  }

  static async getNoConformidades<T = Record<string, unknown>>(
    organizationId: string,
  ): Promise<(T & { id: string })[]> {
    const q = query(
      collection(db, "no_conformidades"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as T & { id: string },
    );
  }
}
