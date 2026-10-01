/**
 * OBRAPRO CHILE — Capa de proveedores de DTE (tipos comunes).
 *
 * ObraPro NO firma ni envía documentos al SII: eso lo hace un PROVEEDOR EXTERNO
 * CERTIFICADO ante el SII (decisión del dueño, oct-2026). Esta capa define el
 * contrato que cualquier proveedor debe cumplir para que el resto del ERP no
 * dependa de uno en particular. Hoy hay un adaptador real (`openfactura.ts`,
 * Haulmer) y uno `simulado` que existe SOLO para tests.
 *
 * Todo lo de este directorio es server-only: maneja API keys.
 */

/** Documentos que se pueden emitir: factura afecta, factura exenta, ND y NC. */
export type TipoDocumentoDTE = 33 | 34 | 56 | 61;

export type ProveedorDTEId = "openfactura";

export type AmbienteDTE = "sandbox" | "produccion";

/**
 * Estado de un DTE desde el punto de vista de ObraPro.
 *  - emitiendo : reclamado por ObraPro, el proveedor aún no confirmó el folio
 *                (o la respuesta se perdió: resultado incierto).
 *  - pendiente : el proveedor lo emitió y lo envió al SII; sin respuesta final.
 *  - aceptado  : el SII lo aceptó (incluye "aceptado con reparos").
 *  - rechazado : el SII lo rechazó. El folio se consumió; hay que emitir otro.
 *  - error     : el proveedor lo rechazó antes de emitirlo (no existe folio).
 */
export type EstadoDTE = "emitiendo" | "pendiente" | "aceptado" | "rechazado" | "error";

export interface EmisorDTE {
  /** RUT con o sin puntos; el adaptador lo normaliza a `76795561-8`. */
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad?: string;
  /** Código de actividad económica (Acteco) del SII, numérico. */
  codigoActividad: number;
  /** Código SII de sucursal (CdgSIISucur), si la empresa lo usa. */
  codigoSucursalSII?: string;
  telefono?: string;
  email?: string;
}

export interface ReceptorDTE {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad?: string;
  email?: string;
}

export interface LineaDTE {
  nombre: string;
  descripcion?: string;
  cantidad: number;
  unidad?: string;
  /** Precio unitario NETO (sin IVA). En documentos exentos, el precio sin impuesto. */
  precioUnitario: number;
  /** true → línea no afecta a IVA (IndExe = 1). */
  exenta: boolean;
}

/** Referencia a otro documento. Obligatoria en NC (61) y ND (56). */
export interface ReferenciaDTE {
  /** Tipo SII del documento referenciado (33, 34, ...). */
  tipoDocumento: number;
  folio: number;
  /** YYYY-MM-DD del documento REFERENCIADO. */
  fecha: string;
  /** 1 = anula el documento, 2 = corrige texto, 3 = corrige montos. */
  codigo: 1 | 2 | 3;
  razon: string;
}

export interface TotalesDTE {
  neto: number;
  exento: number;
  iva: number;
  /** Tasa en puntos porcentuales (19). 0 si el documento no es afecto. */
  tasaIva: number;
  total: number;
}

export interface DocumentoDTE {
  tipo: TipoDocumentoDTE;
  /** YYYY-MM-DD (fecha de emisión del documento). */
  fecha: string;
  emisor: EmisorDTE;
  receptor: ReceptorDTE;
  lineas: LineaDTE[];
  totales: TotalesDTE;
  referencia?: ReferenciaDTE;
  /** 1 = contado, 2 = crédito. Solo facturas. */
  formaPago?: 1 | 2;
  /** YYYY-MM-DD. Solo facturas a crédito. */
  fechaVencimiento?: string;
  /**
   * Clave de idempotencia: la MISMA clave en un reintento garantiza (si el
   * proveedor la respeta) que no se emite dos veces el mismo documento.
   */
  claveIdempotencia: string;
}

/** Identifica un documento ya emitido ante el proveedor. */
export interface ReferenciaEmitido {
  /** Token / identificador de seguimiento que devolvió el proveedor al emitir. */
  trackId?: string;
  tipo: TipoDocumentoDTE;
  folio: number;
  /** RUT del emisor (el proveedor consulta por RUT + tipo + folio). */
  rutEmisor: string;
}

export interface ResultadoEmision {
  folio: number;
  tipo: TipoDocumentoDTE;
  /** Estado inicial tras emitir. Los proveedores devuelven "pendiente": la respuesta final del SII llega después. */
  estado: EstadoDTE;
  /** Identificador de seguimiento del proveedor (token). */
  trackId?: string;
  pdfBase64?: string;
  xmlBase64?: string;
  /** Avisos no fatales del proveedor (ya saneados). */
  advertencias: string[];
}

export interface ResultadoEstado {
  estado: EstadoDTE;
  /** Estado crudo del proveedor/SII, para auditoría. Nunca contiene credenciales. */
  estadoProveedor?: string;
  glosa?: string;
}

export interface PdfDTE {
  base64: string;
}

export interface ResultadoConexion {
  ok: boolean;
  mensaje: string;
}

export interface ProveedorDTE {
  readonly id: ProveedorDTEId | "simulado";
  readonly ambiente: AmbienteDTE;
  emitir(documento: DocumentoDTE): Promise<ResultadoEmision>;
  consultarEstado(ref: ReferenciaEmitido): Promise<ResultadoEstado>;
  obtenerPDF(ref: ReferenciaEmitido): Promise<PdfDTE>;
  /** Comprueba que la credencial funciona sin emitir nada. */
  probarConexion(): Promise<ResultadoConexion>;
}
