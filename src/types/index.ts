import type { Timestamp } from "firebase/firestore";

export type ProjectPhase = "estudio" | "licitacion" | "ejecucion";

export interface Project {
  id?: string;
  nombre: string;
  tipo: string;
  region: string;
  fase: ProjectPhase;
  especialidades: string[];
  /** Timestamp de creación — Firebase serverTimestamp() */
  creadoEn: Timestamp | null;
  /** Timestamp de última actualización — Firebase serverTimestamp() */
  actualizadoEn?: Timestamp | null;
  userId: string;
  presupuesto?: number;
  imagenUrl?: string;
}
