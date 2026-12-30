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
  /**
   * Recibida en parte: al menos un ítem tiene cantidad pendiente.
   *
   * AÑADIDO 2026-08-13 (P1-4). Antes no existía: `procesarRecepcionOCAction`
   * marcaba `RECEPCIONADA` —estado terminal— aunque se recibiera 1 de 100
   * unidades, dejando el resto del pedido imposible de recibir desde la UI.
   * El modal de recepción ya prometía recepción parcial que el backend no
   * soportaba.
   */
  | "RECEPCIONADA_PARCIAL"
  | "RECEPCIONADA" // Equivale a recibida_total
  | "ANULADA";

export const ESTADO_OC_LABELS: Record<EstadoOC, string> = {
  BORRADOR: "Borrador",
  PENDIENTE_APROBACION: "Pendiente Aprobación",
  APROBADA: "Aprobada",
  ENVIADA: "Enviada",
  RECEPCIONADA_PARCIAL: "Recepción Parcial",
  RECEPCIONADA: "Recepcionada",
  ANULADA: "Anulada",
};

/** Colores semánticos para los estados de OC (como var(--*) o clases de badge) */
export const ESTADO_OC_COLOR: Record<EstadoOC, string> = {
  BORRADOR: "var(--text-muted)",
  PENDIENTE_APROBACION: "var(--status-warning)", // amber
  APROBADA: "var(--primary)",
  ENVIADA: "var(--status-info)", // cyan
  RECEPCIONADA_PARCIAL: "var(--accent)", // teal — recibida en parte, sigue abierta
  RECEPCIONADA: "var(--status-success)", // green
  ANULADA: "var(--status-error)", // red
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
  /**
   * Cantidad efectivamente recibida en bodega, acumulada entre recepciones.
   *
   * AÑADIDO 2026-08-13 (P1-4). Es la pieza que permite el 3-way match del lado
   * de la recepción: `procesarRecepcionOCAction` la usa para rechazar recibir
   * más de lo pedido y para saber si la OC quedó completa o parcial. Antes no
   * existía ningún registro de lo recibido, así que la misma OC podía
   * recepcionarse indefinidamente (cada llamada hacía `increment` sobre el
   * stock) y nadie podía detectarlo.
   *
   * Ausente en las OC anteriores a esta fecha: se trata como 0.
   */
  cantidadRecibidaAcumulada?: number;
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
  /**
   * true si la aprobó su propio creador porque no había otra persona con rol
   * para aprobarla (ver `evaluarSegregacionAprobacionOC`). Queda para auditoría.
   */
  autoaprobada?: boolean;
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
  // La recepción física puede ocurrir desde APROBADA (sin pasar por ENVIADA) y
  // puede quedar parcial. RECEPCIONADA_PARCIAL solo admite más recepciones
  // hasta completar: NO se puede anular (30-dic-2026). Cada recepción ya liberó
  // su parte del compromiso, y anular revierte el compromiso completo, así que
  // la partida quedaba con `costoComprometido` negativo (OC de $1.000.000 con
  // $400.000 recibidos → −$400.000). `transicionarEstadoOC` además relee la OC
  // y rechaza la anulación si algún ítem ya tiene recepciones.
  APROBADA: ["ENVIADA", "RECEPCIONADA_PARCIAL", "RECEPCIONADA", "ANULADA"],
  ENVIADA: ["RECEPCIONADA_PARCIAL", "RECEPCIONADA", "ANULADA"],
  RECEPCIONADA_PARCIAL: ["RECEPCIONADA"],
  RECEPCIONADA: [],
  ANULADA: [],
};

// ── Solicitudes de Materiales (requisición de obra) ──────────────────────────
//
// ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
// Hasta ahora la cadena de compras empezaba en la Orden de Compra: alguien en
// oficina central creaba una OC y el sistema recién ahí se enteraba. Pero en
// obra la compra NO empieza así — empieza cuando el jefe de terreno necesita
// material. Ese eslabón vivía fuera del sistema (WhatsApp, papel, llamada), y
// su ausencia tenía tres consecuencias medibles:
//
//   1. Nadie podía responder "¿quién pidió esto y para qué partida?" cuando la
//      OC llegaba a aprobación — el aprobador firmaba a ciegas.
//   2. No existía registro de la demanda NO satisfecha: un material pedido y
//      nunca comprado no dejaba rastro, así que los atrasos de obra por falta
//      de material eran invisibles para gerencia.
//   3. Se compraba material que ya estaba en bodega, porque el solicitante no
//      veía el stock al pedir.
//
// `SolicitudMaterial` cierra ese hueco y es el documento que origina toda la
// cadena: Solicitud → Cotización → OC → Recepción → Costo.

export type EstadoSolicitud =
  | "BORRADOR"
  | "PENDIENTE_APROBACION"
  | "APROBADA" // visada por administración; puede cotizarse o comprarse directo
  | "EN_COTIZACION" // hay una Cotización abierta pidiendo ofertas
  | "ADJUDICADA" // se generó la OC (guarda `ocGeneradaId`)
  | "RECHAZADA";

export const ESTADO_SOLICITUD_LABELS: Record<EstadoSolicitud, string> = {
  BORRADOR: "Borrador",
  PENDIENTE_APROBACION: "Pendiente Aprobación",
  APROBADA: "Aprobada",
  EN_COTIZACION: "En Cotización",
  ADJUDICADA: "Adjudicada",
  RECHAZADA: "Rechazada",
};

export const ESTADO_SOLICITUD_COLOR: Record<EstadoSolicitud, string> = {
  BORRADOR: "var(--text-muted)",
  PENDIENTE_APROBACION: "var(--status-warning)",
  APROBADA: "var(--status-info)",
  EN_COTIZACION: "var(--accent)",
  ADJUDICADA: "var(--status-success)",
  RECHAZADA: "var(--status-error)",
};

/**
 * Prioridad declarada por quien pide. NO es cosmética: ordena la bandeja de
 * aprobación y, en `criticidad`, alimenta el semáforo de días de espera.
 * "critica" significa obra detenida — es la que justifica saltarse cotización.
 */
export type PrioridadSolicitud = "normal" | "urgente" | "critica";

export const PRIORIDAD_LABELS: Record<PrioridadSolicitud, string> = {
  normal: "Normal",
  urgente: "Urgente",
  critica: "Crítica (obra detenida)",
};

export interface ItemSolicitud {
  id: string;
  /** Vínculo al maestro de recursos, igual que `ItemOC.recursoId`. */
  recursoId?: string;
  recursoCodigo?: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  /** Partida del presupuesto que consumirá este material. */
  partidaId?: string;
  partidaCodigo?: string;
  /**
   * Stock que había en la bodega del proyecto al momento de solicitar.
   * Snapshot informativo, NO se recalcula: sirve para auditar después si se
   * compró material que ya estaba disponible.
   */
  stockDisponibleAlSolicitar?: number;
  observacion?: string;
}

export interface SolicitudMaterial {
  id: string;
  organizationId: string;
  proyectoId: string;
  numero: string; // SM-2026-0001
  estado: EstadoSolicitud;
  prioridad: PrioridadSolicitud;
  items: ItemSolicitud[];
  /** Fecha en que el material se necesita en obra. Base del cálculo de atraso. */
  fechaNecesidad: Date | null;
  justificacion: string;
  solicitadoPor: string; // uid
  solicitadoPorNombre: string; // desnormalizado para la bandeja
  aprobadoPor: string | null;
  motivoRechazo?: string;
  /** Cotización abierta a partir de esta solicitud, si se cotizó. */
  cotizacionId?: string;
  /** OC finalmente generada. Cierra la trazabilidad solicitud → compra. */
  ocGeneradaId?: string;
  creadoEn: Date;
  actualizadoEn: Date;
}

export type SolicitudMaterialInput = Omit<
  SolicitudMaterial,
  | "id"
  | "organizationId"
  | "numero"
  | "aprobadoPor"
  | "solicitadoPor"
  | "creadoEn"
  | "actualizadoEn"
>;

export const TRANSICIONES_SOLICITUD: Partial<
  Record<EstadoSolicitud, EstadoSolicitud[]>
> = {
  BORRADOR: ["PENDIENTE_APROBACION", "RECHAZADA"],
  PENDIENTE_APROBACION: ["APROBADA", "BORRADOR", "RECHAZADA"],
  // Una solicitud aprobada puede ir a cotización (lo recomendado) o directo a
  // OC cuando es crítica y no hay tiempo de cotizar.
  APROBADA: ["EN_COTIZACION", "ADJUDICADA", "RECHAZADA"],
  EN_COTIZACION: ["ADJUDICADA", "APROBADA", "RECHAZADA"],
  ADJUDICADA: [],
  RECHAZADA: [],
};

// ── Cotizaciones (RFQ — comparación de ofertas) ──────────────────────────────
//
// ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
// Cotizar a varios proveedores antes de comprar es donde una constructora
// ahorra plata de verdad, y es también el control interno más básico contra
// la compra dirigida. Sin este registro, la decisión de a quién comprarle no
// deja evidencia: no se puede auditar por qué se eligió al proveedor más caro,
// ni demostrar ante una revisión que se comparó.
//
// El modelo guarda TODAS las ofertas recibidas, no solo la ganadora — incluso
// las perdedoras son el dato que permite después medir si un proveedor está
// encareciendo sistemáticamente.

export type EstadoCotizacion =
  | "ABIERTA" // se están recibiendo ofertas
  | "EN_EVALUACION" // cerrada la recepción, comparando
  | "ADJUDICADA" // se eligió proveedor y se generó OC
  | "DESIERTA"; // nadie ofertó o todas se descartaron

export const ESTADO_COTIZACION_LABELS: Record<EstadoCotizacion, string> = {
  ABIERTA: "Abierta",
  EN_EVALUACION: "En Evaluación",
  ADJUDICADA: "Adjudicada",
  DESIERTA: "Desierta",
};

export const ESTADO_COTIZACION_COLOR: Record<EstadoCotizacion, string> = {
  ABIERTA: "var(--status-info)",
  EN_EVALUACION: "var(--status-warning)",
  ADJUDICADA: "var(--status-success)",
  DESIERTA: "var(--text-muted)",
};

/** Precio ofertado por un proveedor para un ítem específico de la solicitud. */
export interface ItemOferta {
  /** `ItemSolicitud.id` al que responde esta línea. */
  itemSolicitudId: string;
  descripcion: string;
  unidad: string;
  cantidadOfertada: number;
  precioUnitario: number;
  /** true si el proveedor declaró no tener/ofrecer este ítem. */
  noDisponible?: boolean;
}

export interface OfertaProveedor {
  proveedorId: string;
  proveedorNombre: string; // desnormalizado
  /**
   * Evaluación histórica del proveedor al momento de ofertar (snapshot).
   * Se congela aquí para que la comparación sea auditable: si el rating cambia
   * después, la justificación de la adjudicación sigue siendo reproducible.
   */
  evaluacionProveedor?: number;
  items: ItemOferta[];
  /** Total ofertado, neto (sin IVA). Se recalcula server-side desde `items`. */
  total: number;
  plazoEntregaDias: number;
  condicionesPago: string;
  /** Días que el proveedor mantiene el precio. */
  validezDias?: number;
  observaciones?: string;
  /**
   * URL de descarga del documento de respaldo (PDF/imagen de la cotización que
   * envió el proveedor), subido a Storage con `uploadOfertaDocumento` ANTES de
   * registrar la oferta — ver la ruta `cotizaciones/{orgId}/{cotizacionId}/...`
   * en storage.rules.
   *
   * Por qué existe (19-ago-2026): sin esto, `OfertaProveedor` es puro dato
   * tipeado por quien registra la oferta, sin respaldo documental. Una
   * auditoría no puede verificar que el precio ingresado corresponde
   * realmente a lo que cotizó el proveedor — necesita poder ver el PDF real.
   * Un único adjunto por oferta alcanza para dejar esa evidencia: no es un
   * repositorio documental, es el respaldo de la línea que se transcribió.
   */
  documentoUrl?: string;
  /** Nombre original del archivo (la URL de Storage no es legible en la UI). */
  documentoNombre?: string;
  recibidaEn: Date;
}

/** Cómo se decidió la adjudicación — queda escrito en el documento. */
export type CriterioAdjudicacion =
  | "menor_precio"
  | "mejor_plazo"
  | "mejor_evaluacion"
  | "ponderado"
  | "manual";

export const CRITERIO_LABELS: Record<CriterioAdjudicacion, string> = {
  menor_precio: "Menor precio",
  mejor_plazo: "Menor plazo de entrega",
  mejor_evaluacion: "Mejor evaluación histórica",
  ponderado: "Puntaje ponderado (precio + plazo + evaluación)",
  manual: "Decisión manual justificada",
};

export interface Cotizacion {
  id: string;
  organizationId: string;
  proyectoId: string;
  /** Solicitud que originó esta cotización. Siempre presente: no se cotiza al aire. */
  solicitudId: string;
  solicitudNumero: string; // desnormalizado
  numero: string; // COT-2026-0001
  estado: EstadoCotizacion;
  /** Proveedores a los que se pidió cotizar (aunque no hayan respondido). */
  proveedoresInvitados: string[];
  ofertas: OfertaProveedor[];
  cierraEn: Date | null;
  proveedorAdjudicadoId?: string;
  criterioAdjudicacion?: CriterioAdjudicacion;
  /**
   * Obligatoria cuando se adjudica a alguien que NO es la mejor oferta según
   * el criterio declarado. Es el control de auditoría del módulo.
   */
  justificacionAdjudicacion?: string;
  ocGeneradaId?: string;
  creadoPor: string;
  adjudicadoPor?: string;
  creadoEn: Date;
  actualizadoEn: Date;
}

export type CotizacionInput = Omit<
  Cotizacion,
  | "id"
  | "organizationId"
  | "numero"
  | "creadoPor"
  | "creadoEn"
  | "actualizadoEn"
>;

export const TRANSICIONES_COTIZACION: Partial<
  Record<EstadoCotizacion, EstadoCotizacion[]>
> = {
  ABIERTA: ["EN_EVALUACION", "DESIERTA"],
  // Se puede volver a ABIERTA si se decide recibir ofertas de más proveedores.
  EN_EVALUACION: ["ADJUDICADA", "ABIERTA", "DESIERTA"],
  ADJUDICADA: [],
  DESIERTA: [],
};
