import { z } from 'zod';

/**
 * ESTUDIOS MPV — ESQUEMA DE ENTIDADES BIM (PlanBIM Chile)
 * Basado en Estándar BIM para Proyectos Públicos
 */

// ══════════════════════════════════════════════════════
// 1. NIVELES DE INFORMACIÓN (NDI)
// ══════════════════════════════════════════════════════
export const NDIVector = z.enum([
  'NDI-1', // Requerimientos de Información (OI)
  'NDI-2', // Perfil / Idea
  'NDI-3', // Anteproyecto / Diseño Básico
  'NDI-4', // Proyecto / Diseño Detallado
  'NDI-5', // Ejecución / Construcción
  'NDI-6', // Operación / As-Built
]);

export type NDI = z.infer<typeof NDIVector>;

// ══════════════════════════════════════════════════════
// 2. TIPOS DE INFORMACIÓN (TDI) - 15 Grupos Estandarizados
// ══════════════════════════════════════════════════════

export const TDIA_GeneralSchema = z.object({
  id: z.string(),
  tipologia: z.string(),
  funcion: z.string(),
  clasificacionIFC: z.string(),
});

export const TDIB_FisicaSchema = z.object({
  largo: z.number().optional(),
  area: z.number().optional(),
  volumen: z.number().optional(),
  peso: z.number().optional(),
});

export const TDID_FabricanteSchema = z.object({
  marca: z.string().optional(),
  modelo: z.string().optional(),
  linkFichaTecnica: z.string().url().optional(),
});

export const TDIE_EspecificacionSchema = z.object({
  material: z.string(),
  transmitanciaTermicaU: z.number().optional(),
  resistenciaFuego: z.string().optional(),
  aislacionAcustica: z.number().optional(),
});

export const TDIF_CostosSchema = z.object({
  codigoItemizado: z.string().optional(),
  unidadMedida: z.string(),
  costoUnitarioEstimado: z.number().optional(),
});

export const TDIK_NormativaSchema = z.object({
  cargaOcupacion: z.number().optional(),
  viasEvacuacion: z.boolean().optional(),
  distanciamientoOGUC: z.number().optional(),
  cumpleNorma: z.boolean(),
});

// Esquema unificado de Entidad BIM
export const BIMEntitySchema = z.object({
  uuid: z.string().uuid(),
  ifcTag: z.string(), // e.g., IfcWall, IfcBeam
  nombre: z.string(),
  ndi: NDIVector,
  tdi: z.object({
    A: TDIA_GeneralSchema,
    B: TDIB_FisicaSchema.optional(),
    D: TDID_FabricanteSchema.optional(),
    E: TDIE_EspecificacionSchema.optional(),
    F: TDIF_CostosSchema.optional(),
    K: TDIK_NormativaSchema.optional(),
  }),
  metadata: z.record(z.string(), z.any()).optional(),
});

export type BIMEntity = z.infer<typeof BIMEntitySchema>;

// ══════════════════════════════════════════════════════
// 3. MODELO FEDERADO (PROYECTO)
// ══════════════════════════════════════════════════════

export const BIMProjectSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  ubicacion: z.string(),
  especialidades: z.array(z.enum(['Arquitectura', 'Estructura', 'MEP', 'Electrico', 'Sanitario'])),
  entidades: z.array(BIMEntitySchema),
  fechaCreacion: z.date(),
  ultimaActualizacion: z.date(),
});

export type BIMProject = z.infer<typeof BIMProjectSchema>;
