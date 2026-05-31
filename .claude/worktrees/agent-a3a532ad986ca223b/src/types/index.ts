export type ProjectPhase = "estudio" | "licitacion" | "ejecucion";

export interface Project {
  id?: string;
  nombre: string;
  tipo: string;
  region: string;
  fase: ProjectPhase;
  especialidades: string[];
  creadoEn: unknown;
  actualizadoEn?: unknown;
  userId: string;
  presupuesto?: number;
  imagenUrl?: string;
}
