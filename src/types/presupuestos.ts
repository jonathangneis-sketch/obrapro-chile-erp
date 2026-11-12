/**
 * ESTUDIOS MVP — Contrato de Datos Central v2
 *
 * REGLA: Este archivo es la única fuente de verdad para todos los tipos
 * del dominio de presupuestos, APUs y recursos.
 */

import type {
  BaseCalculo,
  CierreFinancieroDetallado,
} from "@/lib/domain/economia/tipos";

// ---------------------------------------------------------------------------
// RECURSOS
// ---------------------------------------------------------------------------

export type ResourceCategory =
  | "material"
  | "labor"
  | "equipment"
  | "subcontract";

export type UnitCode =
  | "m"
  | "m2"
  | "m3"
  | "kg"
  | "un"
  | "gl"
  | "ton"
  | "lts"
  | "día"
  | "hr"
  | "mes"
  | "global";

export interface PriceRecord {
  price: number;
  date: string;
  source?: string;
}

export interface Resource {
  id: string;
  category: ResourceCategory;
  descripcion: string;
  unidad: UnitCode;
  priceHistory: PriceRecord[];
  tags?: string[];
  lastUpdated: string;
  version: number;
}

// ---------------------------------------------------------------------------
// APU (Análisis de Precios Unitarios)
// ---------------------------------------------------------------------------

export interface APUItem {
  resourceId: string;
  descripcion: string;
  unidad: UnitCode | string;
  cantidad: number; // Volumen físico o cantidad de unidades del recurso
  rendimiento: number; // Reservado estrictamente para la productividad de mano de obra/equipos
  precioUnitario: number; // Precio unitario final calculado del recurso
  perdida: number; // Expresado como fracción (0.05 = 5%)
  precioComercial?: number; // Precio comercial base del recurso
  valorUnitario?: number; // Valor unitario calculado para el APU (afectado por mermas, leyes sociales o desgaste)
  tipoComponente?: ResourceCategory | string; // Tipo de componente ("material", "labor", "equipment", "subcontract")
  leyesSociales?: number; // Factor de leyes sociales para mano de obra (ej: 0.20 = 20%)
  factorDesgaste?: number; // Factor de desgaste para herramientas (ej: 0.001 - 0.005)
  subtotal?: number; // Calculado: (precio * cantidad * rendimiento) * (1 + perdida)
}

export interface APU {
  id: string;
  codigo: string;
  titulo: string;
  unidad: UnitCode | string;
  items: APUItem[];
  costoDirecto: number;
  version: number;
  actualizadoEn: string;
}

// ---------------------------------------------------------------------------
// CUBICACIONES
// ---------------------------------------------------------------------------

export interface CubicacionItem {
  id?: string; // Campo UI — clave de fila en el editor
  codigo?: string; // Código de la partida
  partida?: string; // Nombre/descripción de la partida
  unidad?: UnitCode | string; // Unidad de medida (m, m2, m3, un, etc.)
  descripcion?: string; // Campo UI — descripción de la medición
  eje?: string; // Eje de ubicación
  tramo?: string; // Tramo de ubicación
  largo?: number; // Medida de largo
  ancho?: number; // Medida de ancho
  alto?: number; // Medida de alto
  cantidad: number; // Cantidad calculada
  precioUnitario?: number; // Precio unitario de la partida
  perdida?: number; // Porcentaje de pérdida/merma (ej. 0.05 = 5%)
  total: number; // Total de la cubicación
}

export interface Cubicacion {
  id: string;
  proyectoId: string;
  apuId: string;
  titulo: string;
  items: CubicacionItem[];
  totalGeneral: number;
}

// ---------------------------------------------------------------------------
// ESPECIALIDADES — ELECTRICIDAD (RIC)
// ---------------------------------------------------------------------------

export interface CircuitoElectrico {
  id: string;
  n: number;
  codigo: string;
  descripcion: string;
  potenciaInstalada: number;
  factorDemanda: number;
  tension: number; // 220 o 380
  tipoConductor: string;
  calibre: string;
  longitud: number;
}

export interface TramoSanitario {
  id: string;
  n: number;
  nombre: string;
  artefactos: { [key: string]: number }; // ID Artefacto -> Cantidad
  longitud: number;
  pendiente: number;
}

// ---------------------------------------------------------------------------
// ESPECIALIDADES — TÉRMICO (OGUC)
// ---------------------------------------------------------------------------

export interface ElementoEnvolvente {
  id: string;
  tipo: "techumbre" | "muro" | "piso_ventilado";
  descripcion: string;
  area: number;
  transmitanciaU: number; // W/m2K
  resistenciaRt: number; // m2K/W
}

export interface CalculoTermico {
  id: string;
  proyectoId: string;
  zona: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  elementos: ElementoEnvolvente[];
  cumpleOGUC: boolean;
}

// ---------------------------------------------------------------------------
// MEMORIAS TÉCNICAS
// ---------------------------------------------------------------------------

export interface TechnicalMemo {
  id: string;
  tipo: "RIC_ELECTRICO" | "RIDDA_SANITARIO" | "OGUC_TERMICO" | "TC6_GAS";
  titulo: string;
  resumenEjecutivo: string;
  datosTecnicos: Record<string, string | number>;
  conclusiones: string[];
  generadoEn: string;
  integrityHash: string;
}

// ---------------------------------------------------------------------------
// PRESUPUESTO
// ---------------------------------------------------------------------------

export interface PresupuestoItem {
  item: string;
  descripcion: string;
  unidad: UnitCode | string;
  cantidad: number;
  precioUnitario: number;
  total: number;
  apuId?: string;
}

export interface PresupuestoTotalesCalculados {
  costoDirecto: number;
  /** Costos indirectos de obra (solo con desglose itemizado; si no, 0/ausente). */
  montoCostosIndirectos?: number;
  montoGastosGenerales: number;
  montoUtilidad: number;
  montoImprevistos: number;
  totalNeto: number;
  montoIva: number;
  totalBruto: number;
}

export interface Presupuesto {
  id: string;
  proyectoId: string;
  version: number;
  items: PresupuestoItem[];
  porcentajes: {
    /** % efectivo de costos indirectos de obra (solo con desglose itemizado). */
    costosIndirectos?: number;
    gastosGenerales: number;
    utilidad: number;
    imprevistos: number;
    iva: number; // % 0 o 19
  };
  /**
   * Bases de cálculo configurables por presupuesto.
   * Default (ausente): todos los % sobre Costo Directo.
   * GG siempre se aplica sobre CD (primera línea de la cascada).
   */
  basesCalculo?: {
    imprevistos?: BaseCalculo;
    utilidad?: BaseCalculo;
  };
  totales: PresupuestoTotalesCalculados;
  /** Snapshot de la configuración económica usada (trazabilidad/reproducibilidad). */
  configuracionAplicada?: CierreFinancieroDetallado["configuracionAplicada"];
  actualizadoEn: string;
  integrityHash?: string;
}

// ---------------------------------------------------------------------------
// AUDITORÍA
// ---------------------------------------------------------------------------

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  action: string;
  reason: string;
  integrityHash: string; // SHA-256
}

// ---------------------------------------------------------------------------
// APU UI — Extensión para el editor de Análisis de Precios Unitarios
// Solo se usa en el componente APUEditor; nunca se persiste directamente.
// Todos los campos de APUItem se vuelven opcionales para el estado interno
// del editor, que no requiere los campos contables (resourceId, rendimiento, perdida).
// ---------------------------------------------------------------------------

export interface APUItemUI extends Partial<APUItem> {
  id?: string; // Clave React local (generada en el cliente)
  tipo?: string; // Categoría visual (material / mano de obra / equipo)
  descripcion: string; // Requerido visualmente en el editor
  unidad: string; // Requerido para mostrar la unidad
  cantidad: number; // Requerido para el cálculo de totales
  precioUnitario: number; // Requerido para el cálculo de totales
  total?: number; // Total calculado en el editor (precio * cantidad)
}

export class CalculationError extends Error {
  constructor(
    public code:
      | "RENDIMIENTO_CERO"
      | "RENDIMIENTO_NEGATIVO"
      | "PRECIO_NEGATIVO"
      | "CANTIDAD_INVALIDA"
      | "PORCENTAJE_INVALIDO"
      | "ITEMS_VACIOS"
      | "PERDIDA_FUERA_DE_RANGO"
      | "CAMPO_REQUERIDO"
      | "INVALID_DATA"
      | "OUT_OF_BOUNDS"
      | "INVALID_NUMERIC",
    public field: string,
    message: string,
  ) {
    super(message);
    this.name = "CalculationError";
  }
}
