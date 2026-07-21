import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../firebase";
import { ProyectoResumen } from "@/hooks/useDashboardData";

export class DashboardRepository {
  static async getDashboardProyectos(organizationId: string): Promise<any[]> {
    const q = query(
      collection(db, "proyectos"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  static async getUltimosPartesDiarios(organizationId: string) {
    try {
      const q = query(
        collection(db, "partes_diarios"),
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
        collection(db, "partes_diarios"),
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

  static async getFinanzasFacturacion(organizationId: string) {
    const q = query(
      collection(db, "finanzas_facturacion"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  static async getRdis(organizationId: string) {
    const q = query(
      collection(db, "rdis"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  static async getNoConformidades(organizationId: string) {
    const q = query(
      collection(db, "no_conformidades"),
      where("organizationId", "==", organizationId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
}
