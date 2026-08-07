/**
 * ObraPro Chile — Tipos de Dominio: Abastecimiento
 * Módulo: Proveedores + Órdenes de Compra
 */

// ── Proveedores ───────────────────────────────────────────────────────────────

export type EstadoProveedor = "activo" | "inactivo" | "bloqueado";

export type EspecialidadProveedor =
  | "materiales"
  | "electrico"
  | "sanitario"
  | "gas"
  | "estructura"
  | "maquinaria"
  | "herramientas"
  | "subcontrato"
  | "servicios"
  | "otro";

export const ESPECIALIDAD_LABELS: Record<EspecialidadProveedor, string> = {
  materiales: "Materiales",
  electrico: "Eléctrico",
  sanitario: "Sanitario",
  gas: "Gas",
  estructura: "Estructura",
  maquinaria: "Maquinaria",
  herramientas: "Herramientas",
  subcontrato: "Subcontrato",
  servicios: "Servicios",
  otro: "Otro",
};

export interface ContactoProveedor {
  nombre: string;
  telefono: string;
  email: string;
}

export interface DireccionProveedor {
  calle: string;
  comuna: string;
  region: string;
}

export interface Proveedor {
  id: string;
  organizationId: string;
  razonSocial: string;
  rut: string; // formato 12.345.678-9
  giro: string;
  especialidades: EspecialidadProveedor[];
  contacto: ContactoProveedor;
  direccion: DireccionProveedor;
  condicionesPago: string; // "30 días", "contado", "60 días"
  evaluacion: number; // 1-5, promedio de ratings
  nEvaluaciones: number;
  estado: EstadoProveedor;
  creadoEn: Date;
  actualizadoEn: Date;
}

export type ProveedorInput = Omit<
  Proveedor,
  | "id"
  | "organizationId"
  | "evaluacion"
  | "nEvaluaciones"
  | "creadoEn"
  | "actualizadoEn"
>;

// ── Órdenes de Compra ─────────────────────────────────────────────────────────

export type EstadoOC =
  | "BORRADOR"
  | "PENDIENTE_APROBACION"
  | "APROBADA"
  | "ENVIADA"
  | "RECEPCIONADA" // Equivale a recibida_total
  | "ANULADA";

export const ESTADO_OC_LABELS: Record<EstadoOC, string> = {
  BORRADOR: "Borrador",
  PENDIENTE_APROBACION: "Pendiente Aprobación",
  APROBADA: "Aprobada",
  ENVIADA: "Enviada",
  RECEPCIONADA: "Recepcionada",
  ANULADA: "Anulada",
};

/** Colores semánticos para los estados de OC (como var(--*) o clases de badge) */
export const ESTADO_OC_COLOR: Record<EstadoOC, string> = {
  BORRADOR: "var(--text-muted)",
  PENDIENTE_APROBACION: "#d97706", // amber
  APROBADA: "var(--primary)",
  ENVIADA: "#0891b2", // cyan
  RECEPCIONADA: "#16a34a", // green
  ANULADA: "#dc2626", // red
};

export type MonedaOC = "CLP" | "USD" | "UF";

export interface ItemOC {
  id: string;
  partidaId?: string; // Vinculación con el APU (opcional temporalmente si hay OC sin APU, pero requerido para escudo)
  /**
   * Recurso del catálogo maestro que se está comprando (`Resource.id` de
   * `@/types/apu`). Cierra la cadena Catálogo → OC → Bodega → Costo.
   *
   * Sin este campo, al recibir la OC el material se emparejaba con la bodega
   * comparando `descripcion` como texto exacto, así que una diferencia de un
   * espacio creaba un ítem de stock duplicado y silencioso.
   *
   * Opcional: las OC anteriores al 07-ago-2026 no lo tienen, y existen
   * compras puntuales fuera de catálogo.
   */
  recursoId?: string;
  recursoCodigo?: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  descuento: number; // porcentaje 0-100
  total: number; // calculado: cantidad × precioUnitario × (1 - descuento/100)
}

export interface OrdenCompra {
  id: string;
  organizationId: string;
  proyectoId: string;
  proveedorId: string;
  proveedorNombre: string; // desnormalizado para listados rápidos
  numero: string; // OC-2025-0001
  estado: EstadoOC;
  items: ItemOC[];
  subtotal: number;
  iva: number; // 19% sobre subtotal
  total: number;
  moneda: MonedaOC;
  condicionesPago: string;
  fechaEntregaEsperada: Date | null;
  observaciones: string;
  aprobadoPor: string | null; // uid del aprobador
  creadoPor: string; // uid del creador
  creadoEn: Date;
  actualizadoEn: Date;
  tieneDesviacion?: boolean;
  mensajeDesviacion?: string;
  /**
   * true cuando la aprobación de esta OC ya comprometió su costo en las
   * partidas del presupuesto (`procesarAprobacionCascade`). Actúa como
   * guardia de idempotencia: si la OC vuelve a pasar por APROBADA, el
   * compromiso no se aplica dos veces. Ausente en las OC anteriores al
   * 07-ago-2026 (se trata como `false`).
   */
  compromisoAplicado?: boolean;
  /** Monto efectivamente comprometido al aprobar (suma de ítems con partidaId). */
  montoComprometido?: number;
}

export type OrdenCompraInput = Omit<
  OrdenCompra,
  | "id"
  | "organizationId"
  | "numero"
  | "subtotal"
  | "iva"
  | "total"
  | "aprobadoPor"
  | "creadoPor"
  | "creadoEn"
  | "actualizadoEn"
>;

export interface TotalesOC {
  subtotal: number;
  iva: number;
  total: number;
}

// ── Transiciones de estado válidas ───────────────────────────────────────────

export const TRANSICIONES_OC: Partial<Record<EstadoOC, EstadoOC[]>> = {
  BORRADOR: ["PENDIENTE_APROBACION", "ANULADA"],
  PENDIENTE_APROBACION: ["APROBADA", "BORRADOR", "ANULADA"],
  APROBADA: ["ENVIADA", "ANULADA"],
  ENVIADA: ["RECEPCIONADA", "ANULADA"],
  RECEPCIONADA: [],
  ANULADA: [],
};
