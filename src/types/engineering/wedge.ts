export type EspecialidadOrigen = "SUELOS" | "TOPOGRAFIA" | "ESTRUCTURAL" | "ARQUITECTURA";

export interface VinculoAPU {
  apuId: string;
  detalleId?: string; // Si impacta un recurso específico dentro del APU
  parametroAfectado: "RENDIMIENTO" | "FACTOR_AJUSTE" | "CANTIDAD_GLOBAL";
  descripcion: string;
}

export interface CubicacionPayload {
  id: string;
  especialidad: EspecialidadOrigen;
  timestamp: string;
  projectId: string;
  
  // Data inyectada
  valor: number;
  unidad: string;
  
  // Vínculos
  vinculosAPU: VinculoAPU[];
  
  // Metadata del ensayo o modelo
  origenReferencia: string; // ej: "Ensayo_Proctor_001", "Revit_IFC_V3"
  notas: string;
}

export interface EnsayoSuelos {
  id: string;
  fecha: string;
  codigoEnsayo: string;
  
  // Parámetros
  humedadOptima: number; // %
  esponjamiento: number; // % de expansión
  densidadMaxima: number; // kg/m3
  clasificacionUSCS: string;
  
  // Vinculo WEDGE
  cubicacionIdGenerada?: string; 
}
