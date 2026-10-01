import { db } from "../firebase";
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  where,
} from "firebase/firestore";
import { sinUndefined } from "@/lib/utils/firestoreData";

/**
 * Repositorio de Mantenciones (Activos → Maquinaria → Mantenciones).
 *
 * Centraliza el acceso a Firestore que antes vivía directo en
 * `app/dashboard/activos/mantenciones/page.tsx`. Toda lectura/escritura filtra
 * o estampa `organizationId` aquí — ningún componente de UI debe importar
 * `firebase/firestore` para este módulo.
 */

export type TipoMantencion =
  | "Preventiva"
  | "Correctiva"
  | "Revisión Técnica"
  | "Cambio Aceite"
  | "Otro";
export type EstadoMantencion =
  | "Programada"
  | "En Curso"
  | "Completada"
  | "Vencida";

export interface Maquinaria {
  id: string;
  patente: string;
  marcaModelo: string;
  tipo: string;
}

export interface Mantencion {
  id: string;
  organizationId: string;
  maquinariaId: string;
  maquinariaNombre: string;
  tipo: TipoMantencion;
  descripcion: string;
  tecnico: string;
  fechaProgramada: string;
  fechaEjecucion: string;
  costoEstimado: number;
  costoReal: number;
  estado: EstadoMantencion;
  observaciones: string;
}

/** Datos editables desde el formulario — id/organizationId los estampa el repositorio. */
export type NuevaMantencion = Omit<Mantencion, "id" | "organizationId">;

const MANTENCIONES_COLLECTION = "mantenciones";
const MAQUINARIA_COLLECTION = "activos_maquinaria";

export class MantencionRepository {
  /** Lista las mantenciones de la organización, ordenadas por fecha programada ascendente. */
  async listByOrganization(organizationId: string): Promise<Mantencion[]> {
    const snap = await getDocs(
      query(
        collection(db, MANTENCIONES_COLLECTION),
        where("organizationId", "==", organizationId),
      ),
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Mantencion)
      .sort((a, b) => a.fechaProgramada.localeCompare(b.fechaProgramada));
  }

  /** Crea una mantención. El organizationId SIEMPRE viene del llamador autenticado, nunca del form. */
  async create(organizationId: string, data: NuevaMantencion): Promise<string> {
    const ref = await addDoc(
      collection(db, MANTENCIONES_COLLECTION),
      sinUndefined({
        ...data,
        organizationId,
        _ts: serverTimestamp(),
      }),
    );
    return ref.id;
  }

  /**
   * Cambia el estado de una mantención (Programada → En Curso → Completada).
   * Antes solo existía alta y listado: una mantención no se podía cerrar ni
   * registrar su costo real, así que el historial quedaba siempre "Programada".
   */
  async actualizarEstado(
    id: string,
    estado: EstadoMantencion,
    extra?: { fechaEjecucion?: string; costoReal?: number },
  ): Promise<void> {
    await updateDoc(
      doc(db, MANTENCIONES_COLLECTION, id),
      sinUndefined({ estado, ...extra, _ts: serverTimestamp() }),
    );
  }

  /** Maquinaria de la organización, para poblar el selector de equipos del formulario. */
  async listMaquinariaByOrganization(
    organizationId: string,
  ): Promise<Maquinaria[]> {
    const snap = await getDocs(
      query(
        collection(db, MAQUINARIA_COLLECTION),
        where("organizationId", "==", organizationId),
      ),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        patente: (data.patente as string) ?? "",
        marcaModelo: (data.marcaModelo as string) ?? "",
        tipo: (data.tipo as string) ?? "",
      };
    });
  }
}

export const mantencionRepository = new MantencionRepository();
