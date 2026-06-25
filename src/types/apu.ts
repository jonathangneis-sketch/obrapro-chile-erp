/**
 * Tipos base para el Dominio de APU (Análisis de Precios Unitarios)
 */

export type ResourceCategory = "MATERIAL" | "MANO_OBRA" | "EQUIPO" | "SUBCONTRATO";
export type APUStatus = "BORRADOR" | "VIGENTE" | "OBSOLETO";
export type DependencyType = "FS" | "SS" | "FF" | "SF";

export interface Dependency {
  predecessorId: string;
  type: DependencyType;
  lagDays?: number;
}

/**
 * Entidad Maestro del Catálogo de Recursos (Global por Tenant)
 */
export interface Resource {
  id: string;
  organizationId: string;
  codigo: string;             // Ej: MAT-0001
  descripcion: string;
  categoria: ResourceCategory;
  unidad: string;             // Ej: m3, hh, día, un
  precioBase: number;
  moneda: "CLP" | "UF";
  codigoClasificacion?: string;
  activo: boolean;            // Soft Delete flag
  proveedor?: string;         // Campo editable
  observaciones?: string;     // Notas internas editables
  actualizadoEn: string;
}

/**
 * Snapshot inmutable guardado dentro del APU al vincular un recurso
 */
export interface ResourceSnapshot {
  recursoId: string;
  codigo: string;
  descripcion: string;
  categoria: ResourceCategory;
  unidad: string;
  codigoClasificacion?: string;
  precioSnapshot: number;
}

/**
 * Detalle (Línea) de un APU
 */
export interface APUDetail {
  id: string;                       // UUID para React keys
  recurso: ResourceSnapshot;
  rendimiento: number;              // Cuánto insumo para 1 unidad de APU
  factorAjuste: number;             // Ej: 1.05 (5% pérdida/merma/eficiencia)
  subtotal: number;                 // Calculado: rendimiento * factorAjuste * precioSnapshot
}

/**
 * Cabecera de un APU (Análisis de Precio Unitario)
 */
export interface APU {
  id: string;
  organizationId: string;
  codigo: string;
  version: number;
  estado: APUStatus;
  descripcion: string;
  unidad: string;
  codigoClasificacion?: string;
  
  // Variables Globales del APU
  rendimientoDiario: number; // Cantidad producida por día (Ej: 15 m2/día)
  unidadRendimiento?: string; // Ej: "m2/día"
  duracion?: number;         // Calculado (Cubicacion / rendimientoDiario) en Ppto/Gantt
  leyesSocialesPct: number;  // Ej: 0.45 (Aplica a Mano de Obra)
  
  // CPM y Gantt Integration
  dependencies?: Dependency[]; // Modelo futuro FS/SS/FF/SF con lag.
  /** @deprecated Usar dependencies cuando se implemente CPM completo. */
  predecesoras?: string[];   // IDs de APUs/Actividades predecesoras (CPM)
  sucesoras?: string[];      // IDs de APUs/Actividades sucesoras (CPM)
  cuadrillaSugerida?: string; // Ej: "1 Maestro + 2 Ayudantes"
  tipoActividad?: "CRITICA" | "NORMAL" | "HITO"; // Meta-data CPM

  detalles: APUDetail[];
  recursosIds: string[];     // Index for array-contains querying
  costoDirecto: number;      // Calculado dinámicamente sumando detalles
  creadoEn: string;
  actualizadoEn: string;
}

export interface ApuSnapshot {
  apuId: string;
  codigo: string;
  version: number;
  estadoAlSnapshot: APUStatus;
  descripcion: string;
  unidad: string;
  codigoClasificacion?: string;
  costoDirectoSnapshot: number;
  detallesSnapshot: APUDetail[];
  creadoSnapshotEn: string;
}

/**
 * Configuración de Pie de Presupuesto
 */
export interface BudgetConfig {
  gastosGeneralesPorcentaje: number;
  utilidadPorcentaje: number;
  imprevistosPorcentaje: number;
  ivaPorcentaje: number;
}

/**
 * Partida de Presupuesto
 * Representa la instancia de un APU aplicada a una volumetría específica.
 */
export interface BudgetPartida {
  id: string;
  item: string;               // Ej: "1.1.1"
  descripcion: string;
  unidad: string;
  cantidadCubierta: number;   // Volumetría calculada o cubicada
  apuId: string;              // Referencia al APU
  apuSnapshot?: ApuSnapshot;
  costoDirectoSnapshot: number; // Snapshot inmutable del costo unitario
  total: number;              // cantidadCubierta * costoDirectoSnapshot
}
