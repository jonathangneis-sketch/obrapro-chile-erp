import { z } from "zod";

// --- PlanBIM Chile Enums ---
export const NDIVersion = z.enum(["NDI-1", "NDI-2", "NDI-3", "NDI-4", "NDI-5", "NDI-6"]);

// --- Electric Schema (RIC SEC) ---
export const ConductorSchema = z.object({
  tipo: z.string(), // e.g., EVA, THHN
  material: z.enum(["Cobre", "Aluminio"]),
  seccion: z.number().min(1.5), // mm2
  capacidadAmpere: z.number(),
  canalizacion: z.string(),
});

export const ProteccionSchema = z.object({
  tipo: z.enum(["Termomagnetica", "Diferencial"]),
  polos: z.number().int().min(1).max(4),
  curva: z.enum(["B", "C", "D"]),
  capacidadNominal: z.number(), // In
  capacidadRuptura: z.number(), // kA
  sensibilidad: z.number().optional(), // mA para diferenciales
});

export const CircuitoSchema = z.object({
  id: z.string().uuid(),
  numero: z.number().int().min(1),
  descripcion: z.string(),
  puntosConsumo: z.number().int().min(1),
  potenciaInstalada: z.number(), // Watts
  cosPhi: z.number().min(0.1).max(1).default(0.93),
  voltaje: z.number().default(220),
  longitud: z.number(), // metros
  conductor: ConductorSchema,
  proteccion: ProteccionSchema,
  fase: z.enum(["R", "S", "T"]),
});

export const TableroSchema = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  ubicación: z.string(),
  gradoProteccion: z.string().default("IP44"),
  resistenciaMecanica: z.string().default("IK08"),
  circuitos: z.array(CircuitoSchema),
  potenciaTotal: z.number(),
  factorDemanda: z.number().min(0.1).max(1).default(1),
});

export const ProyectoSchema = z.object({
  id: z.string().uuid(),
  titulo: z.string(),
  cliente: z.string(),
  fechaCreacion: z.date(),
  nivelDesarrollo: NDIVersion.default("NDI-3"),
  modulos: z.array(z.string()), // e.g. ["electrico", "sanitario"]
  metadata: z.record(z.string(), z.any()), // Para TDI_A al TDI_O
});

export type Proyecto = z.infer<typeof ProyectoSchema>;
export type Tablero = z.infer<typeof TableroSchema>;
export type Circuito = z.infer<typeof CircuitoSchema>;
export type Conductor = z.infer<typeof ConductorSchema>;
export type Proteccion = z.infer<typeof ProteccionSchema>;
