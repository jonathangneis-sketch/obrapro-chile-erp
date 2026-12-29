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

export const FUENTE_NC_RAIZ = "raiz";
export const FUENTE_NC_PROYECTOS = "proyectos";

export interface LecturaNoConformidades<T> {
  items: (T & { id: string })[];
  /** Fuentes que fallaron al leerse: el conteo puede estar incompleto. */
  fuentesConError: string[];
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

  /**
   * Cuentas por cobrar de EDP aún sin cobrar. Consulta acotada: solo lee las
   * pendientes (los dos escritores siempre guardan `estadoCobranza`).
   */
  static async getCuentasPorCobrarPendientes<T = Record<string, unknown>>(
    organizationId: string,
  ): Promise<(T & { id: string })[]> {
    const snap = await getDocs(
      query(
        collection(db, "cuentas_por_cobrar"),
        where("organizationId", "==", organizationId),
        where("estadoCobranza", "==", "pendiente"),
      ),
    );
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

  /**
   * NC de UNA obra (ficha de obra). Mismas dos fuentes que `leerNoConformidades`
   * pero sin recorrer todos los proyectos de la empresa: lee la subcolección de
   * la obra y, de la colección raíz antigua, solo las de esa obra.
   */
  static async leerNoConformidadesDeObra<T extends { proyectoId?: string } = Record<string, unknown>>(
    organizationId: string,
    proyectoId: string,
  ): Promise<LecturaNoConformidades<T>> {
    const porId = new Map<string, T & { id: string }>();
    const fuentesConError: string[] = [];

    try {
      const snap = await getDocs(
        query(
          collection(db, "no_conformidades"),
          where("organizationId", "==", organizationId),
          where("proyectoId", "==", proyectoId),
        ),
      );
      for (const d of snap.docs) {
        const dato = { id: d.id, ...d.data() } as T & { id: string };
        if (dato.proyectoId === proyectoId) porId.set(d.id, dato);
      }
    } catch {
      fuentesConError.push(FUENTE_NC_RAIZ);
    }

    try {
      const snap = await getDocs(collection(db, "proyectos", proyectoId, "no_conformidades"));
      for (const d of snap.docs) {
        porId.set(d.id, { id: d.id, ...d.data() } as T & { id: string });
      }
    } catch {
      fuentesConError.push(FUENTE_NC_PROYECTOS);
    }

    return { items: [...porId.values()], fuentesConError };
  }

  /**
   * NC de obra: las nuevas viven en `proyectos/{id}/no_conformidades`; la
   * colección raíz es la forma antigua. Se leen ambas, el doc del proyecto
   * gana ante el mismo id. Nunca lanza: informa qué fuentes fallaron.
   */
  static async leerNoConformidades<T = Record<string, unknown>>(
    organizationId: string,
  ): Promise<LecturaNoConformidades<T>> {
    const porId = new Map<string, T & { id: string }>();
    const fuentesConError: string[] = [];

    try {
      const raiz = await DashboardRepository.getNoConformidades<T>(organizationId);
      for (const d of raiz) porId.set(d.id, d);
    } catch {
      fuentesConError.push(FUENTE_NC_RAIZ);
    }

    try {
      const proyectos = await DashboardRepository.getDashboardProyectos(organizationId);
      const lecturas = await Promise.allSettled(
        proyectos.map((p) => getDocs(collection(db, "proyectos", p.id, "no_conformidades"))),
      );
      let fallo = false;
      for (const r of lecturas) {
        if (r.status === "rejected") {
          fallo = true;
          continue;
        }
        for (const d of r.value.docs) {
          porId.set(d.id, { id: d.id, ...d.data() } as T & { id: string });
        }
      }
      if (fallo) fuentesConError.push(FUENTE_NC_PROYECTOS);
    } catch {
      fuentesConError.push(FUENTE_NC_PROYECTOS);
    }

    return { items: [...porId.values()], fuentesConError };
  }
}
