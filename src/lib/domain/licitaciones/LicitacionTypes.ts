export type TipoLicitacion = "L1" | "LE" | "LP" | "LR" | "LS" | "Compra Ágil" | "Otro";
export type EstadoLicitacionMP = "Publicada" | "Cerrada" | "Adjudicada" | "Desierta" | "Cancelada";

export interface OportunidadLicitacion {
  id: string; // ID interno o mismo codigoLicitacion
  codigoLicitacion: string; // Ej: 1509-5-L114
  organismo: string;
  objeto: string;
  tipo: TipoLicitacion;
  monto: number; // Monto estimado CLP
  region: string;
  fechaCierre: string; // ISO String
  estado: EstadoLicitacionMP;
  matchScore: number; // 0-100
  fuente: "Licitaciones" | "CompraAgil";
  precalificacion?: {
    chileProveedoresHabil: boolean;
    capacidadEconomica: boolean;
    documentosVigentes: boolean;
    score: number;
  };
  etapaLocal: string; // Para el Kanban (Prospecto, etc.)
  createdAt?: string;
  updatedAt?: string;
}

// Representación cruda de la API de Mercado Público (Licitaciones.json)
export interface MPLicitacionItem {
  CodigoExterno: string;
  Nombre: string;
  CodigoEstado: number;
  Estado: string;
  FechaCierre?: string;
  Adjudicacion?: unknown;
  MontoEstimado?: number;
  Comprador?: {
    NombreOrganismo: string;
    RegionUnidad: string;
  };
  [key: string]: unknown;
}
