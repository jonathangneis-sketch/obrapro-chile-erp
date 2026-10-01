import { db } from "../firebase";
import { sinUndefined } from "../utils/firestoreData";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";

export type EstadoTramite =
  | "pendiente"
  | "en_tramitacion"
  | "aprobado"
  | "rechazado";

export interface Tramite {
  id: string;
  nombre: string;
  entidad: string;
  estado: EstadoTramite;
  fechaIngreso: string;
  fechaVencimiento: string;
  numero: string;
  notas: string;
  proyectoId: string;
  creadoEn?: unknown;
  actualizadoEn?: unknown;
}

const BASE_COLLECTION = "tramites_dom";

export class TramitesService {
  /** Obtiene todos los trámites asociados a un proyecto */
  async listByProyecto(proyectoId: string): Promise<Tramite[]> {
    const q = query(
      collection(db, BASE_COLLECTION),
      where("proyectoId", "==", proyectoId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Tramite);
  }

  /**
   * Crea o actualiza un trámite.
   *
   * Antes hacía `getDoc` para decidir entre create/update, pero las reglas de
   * `tramites_dom` leen `resource.data.proyectoId`: el `get` de un documento
   * inexistente se deniega, así que crear un trámite nuevo SIEMPRE fallaba con
   * permission-denied. `setDoc(merge)` sobre un id inexistente es un `create`
   * (valida `request.resource`) y sobre uno existente es un `update`.
   */
  async save(tramite: Tramite): Promise<void> {
    const ref = doc(db, BASE_COLLECTION, tramite.id);
    await setDoc(
      ref,
      sinUndefined({
        ...tramite,
        ...(tramite.creadoEn ? {} : { creadoEn: serverTimestamp() }),
        actualizadoEn: serverTimestamp(),
      }),
      { merge: true },
    );
  }

  /** Elimina un trámite */
  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, BASE_COLLECTION, id));
  }
}

export const tramitesService = new TramitesService();
