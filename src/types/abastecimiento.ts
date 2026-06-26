/**
 * ObraPro Chile — Tipos de Dominio: Abastecimiento
 * Módulo: Proveedores + Órdenes de Compra
 */

// ── Proveedores ───────────────────────────────────────────────────────────────

export type EstadoProveedor = 'activo' | 'inactivo' | 'bloqueado';

export type EspecialidadProveedor =
  | 'materiales'
  | 'electrico'
  | 'sanitario'
  | 'gas'
  | 'estructura'
  | 'maquinaria'
  | 'herramientas'
  | 'subcontrato'
  | 'servicios'
  | 'otro';

export const ESPECIALIDAD_LABELS: Record<EspecialidadProveedor, string> = {
  materiales: 'Materiales',
  electrico: 'Eléctrico',
  sanitario: 'Sanitario',
  gas: 'Gas',
  estructura: 'Estructura',
  maquinaria: 'Maquinaria',
  herramientas: 'Herramientas',
  subcontrato: 'Subcontrato',
  servicios: 'Servicios',
  otro: 'Otro',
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
  rut: string;                        // formato 12.345.678-9
  giro: string;
  especialidades: EspecialidadProveedor[];
  contacto: ContactoProveedor;
  direccion: DireccionProveedor;
  condicionesPago: string;            // "30 días", "contado", "60 días"
  evaluacion: number;                 // 1-5, promedio de ratings
  nEvaluaciones: number;
  estado: EstadoProveedor;
  creadoEn: Date;
  actualizadoEn: Date;
}

export type ProveedorInput = Omit<Proveedor, 'id' | 'organizationId' | 'evaluacion' | 'nEvaluaciones' | 'creadoEn' | 'actualizadoEn'>;

// ── Órdenes de Compra ─────────────────────────────────────────────────────────

export type EstadoOC =
  | 'borrador'
  | 'pendiente_aprobacion'
  | 'aprobada'
  | 'enviada'
  | 'recibida_parcial'
  | 'recibida_total'
  | 'anulada';

export const ESTADO_OC_LABELS: Record<EstadoOC, string> = {
  borrador: 'Borrador',
  pendiente_aprobacion: 'Pendiente aprobación',
  aprobada: 'Aprobada',
  enviada: 'Enviada',
  recibida_parcial: 'Recibida parcial',
  recibida_total: 'Recibida total',
  anulada: 'Anulada',
};

/** Colores semánticos para los estados de OC (como var(--*) o clases de badge) */
export const ESTADO_OC_COLOR: Record<EstadoOC, string> = {
  borrador: 'var(--text-muted)',
  pendiente_aprobacion: '#d97706',   // amber
  aprobada: 'var(--primary)',
  enviada: '#0891b2',                // cyan
  recibida_parcial: '#7c3aed',       // violet
  recibida_total: '#16a34a',         // green
  anulada: '#dc2626',                // red
};

export type MonedaOC = 'CLP' | 'USD' | 'UF';

export interface ItemOC {
  id: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  descuento: number;     // porcentaje 0-100
  total: number;         // calculado: cantidad × precioUnitario × (1 - descuento/100)
}

export interface OrdenCompra {
  id: string;
  organizationId: string;
  proyectoId: string;
  proveedorId: string;
  proveedorNombre: string;           // desnormalizado para listados rápidos
  numero: string;                    // OC-2025-0001
  estado: EstadoOC;
  items: ItemOC[];
  subtotal: number;
  iva: number;                       // 19% sobre subtotal
  total: number;
  moneda: MonedaOC;
  condicionesPago: string;
  fechaEntregaEsperada: Date | null;
  observaciones: string;
  aprobadoPor: string | null;        // uid del aprobador
  creadoPor: string;                 // uid del creador
  creadoEn: Date;
  actualizadoEn: Date;
}

export type OrdenCompraInput = Omit<
  OrdenCompra,
  'id' | 'organizationId' | 'numero' | 'subtotal' | 'iva' | 'total' | 'aprobadoPor' | 'creadoPor' | 'creadoEn' | 'actualizadoEn'
>;

export interface TotalesOC {
  subtotal: number;
  iva: number;
  total: number;
}

// ── Transiciones de estado válidas ───────────────────────────────────────────

export const TRANSICIONES_OC: Partial<Record<EstadoOC, EstadoOC[]>> = {
  borrador:             ['pendiente_aprobacion', 'anulada'],
  pendiente_aprobacion: ['aprobada', 'borrador', 'anulada'],
  aprobada:             ['enviada', 'anulada'],
  enviada:              ['recibida_parcial', 'recibida_total', 'anulada'],
  recibida_parcial:     ['recibida_total', 'anulada'],
  recibida_total:       [],
  anulada:              [],
};
