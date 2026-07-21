import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  updateDoc,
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

  /** Crea o actualiza un trámite */
  async save(tramite: Tramite): Promise<void> {
    const ref = doc(db, BASE_COLLECTION, tramite.id);
    const snap = await getDoc(ref);

    if (snap.exists()) {
      await updateDoc(ref, {
        ...tramite,
        actualizadoEn: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...tramite,
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      });
    }
  }

  /** Elimina un trámite */
  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, BASE_COLLECTION, id));
  }
}

export const tramitesService = new TramitesService();
