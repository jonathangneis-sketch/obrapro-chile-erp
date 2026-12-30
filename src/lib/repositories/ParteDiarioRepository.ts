import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface AsistenciaEnParte {
  trabajadorId: string;
  estado: string;
}

/** Asistencia anotada en el parte diario de un día ("YYYY-MM-DD"); vacía si no hay parte. */
export async function leerAsistenciaDelParte(
  proyectoId: string,
  fecha: string,
): Promise<AsistenciaEnParte[]> {
  const snap = await getDoc(doc(db, "proyectos", proyectoId, "partes_diarios", fecha));
  const lista: unknown = snap.data()?.asistencia;
  return Array.isArray(lista) ? (lista as AsistenciaEnParte[]) : [];
}
