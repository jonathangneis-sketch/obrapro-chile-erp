import type { LineaEDP } from "./edp";

export type TipoDocumentoFinanciero =
  | "factura_electronica"
  | "boleta"
  | "boleta_honorarios"
  | "voucher_transbank"
  | "factura_exenta"
  | "otro";

export type CategoriaGasto =
  | "materiales"
  | "equipos"
  | "mano_obra"
  | "subcontratos"
  | "gastos_generales"
  | "impuestos"
  | "otro";

export interface Gasto {
  id: string; // ID en Firestore
  organizationId: string;
  projectId: string; // Relación con el proyecto activo

  // Datos del Documento
  tipoDocumento: TipoDocumentoFinanciero;
  numeroDocumento: number | string;
  rutProveedor: string;
  razonSocial: string;
  fechaEmision: string; // ISO 8601

  // Datos Financieros / Tributarios
  montoNeto: number;
  montoIva: number; // Típicamente 19% en Chile
  montoTotal: number;

  // Otros impuestos específicos (ILA, Petróleo, Retenciones)
  otrosImpuestos?: number;

  // Clasificación para control de costos
  categoria: CategoriaGasto;
  descripcion: string; // Glosa de la compra

  /**
   * Orden de Compra que originó esta factura, si viene de una.
   *
   * AÑADIDO 2026-08-13. Es el discriminador que permite calcular el costo
   * incurrido sin doble conteo: una factura CON `ocId` respalda material que
   * ya entró a bodega y ya se imputó a la partida vía `costoIncurridoTotal`,
   * así que sumarla otra vez contaría el mismo peso dos veces. Una factura SIN
   * `ocId` (servicios, subcontratos, fletes, permisos) no tiene ninguna otra
   * vía de entrada al costo, así que debe sumar.
   *
   * Antes no existía: el incurrido sumaba `costoIncurridoTotal + gastos` sin
   * distinguir, sobre-reportando el costo de materiales. Quitar los gastos sin
   * más habría sub-reportado subcontratos y servicios, que es peor.
   *
   * Opcional: los gastos anteriores a esta fecha no lo tienen y se tratan como
   * costo independiente (el criterio conservador: mejor sobre-contar que
   * perder un costo real).
   */
  ocId?: string;

  estadoPago: "pagado" | "pendiente" | "vencido";

  // Auditoría y Respaldos
  urlRespaldoPdf?: string; // URL en Storage del PDF de la factura
  creadoPor: string; // uid
  _ts?: unknown; // Firestore serverTimestamp
}

export interface EstadoDePago {
  id: string;
  organizationId: string;
  projectId: string;

  numeroEdp: number; // Correlativo (Ej: EDP N° 1) — único nombre de campo canónico en todo el repo
  nombreCorto: string; // Ej: "EDP N° 1 - Fundaciones"
  fechaCorte: string; // ISO 8601
  fechaEmision: string; // ISO 8601

  // Si el EDP es de un subcontratista (gate F30-1 de cumplimiento laboral)
  subcontratoId?: string;
  // Detalle por partida cuando el EDP se generó desde el itemizado
  // (unificado 4-ago-2026 desde el extinto tipo `EstadoPago`)
  lineas?: LineaEDP[];
  montoTotalBruto?: number; // Suma bruta de líneas, antes de retención/IVA
  /**
   * Valorización a precio del avance del período: costo directo de las líneas
   * más su parte proporcional de indirectos, GG, imprevistos y utilidad.
   * `montoNetoCobrado` = `valorizacion.neto`. Ausente en EDP antiguos (a CD).
   */
  valorizacion?: import("@/lib/domain/economia").ValorizacionAvance;
  /** RDO cerrados incluidos como respaldo del avance del período. */
  respaldoPartesDiarios?: {
    desde: string;
    hasta: string;
    cantidad: number;
    referencias: Array<{ fecha: string; numero: number }>;
  };

  // Financiero
  porcentajeAvanceAcumulado: number;

  montoNetoCobrado: number;
  montoIvaCobrado: number;
  montoTotalCobrado: number;

  // Retenciones
  porcentajeRetencionGarantia: number; // Ej: 5 o 10
  montoRetencionGarantia: number;
  /**
   * Devolución manual de la retención de garantía al cierre de la obra.
   * Se registra solo con respaldo documental (acta de recepción, finiquito o
   * liberación de garantía). Ausente = pendiente de devolución.
   */
  retencionDevuelta?: boolean;
  /** Fecha YYYY-MM-DD en que se devolvió la retención (solo si `retencionDevuelta`). */
  fechaDevolucionRetencion?: string;
  /** UID que registró la devolución. */
  devueltaPor?: string;

  montoLiquidoAPagar: number; // Lo que realmente transfiere el mandante

  // Tributario
  facturado: boolean;
  folioFacturaVenta?: number | string;
  estadoPago: "pagado" | "pendiente" | "vencido";
  /** Fecha YYYY-MM-DD en que se cobró (la escribe el cobro de su factura o CxC). */
  fechaPago?: string;

  // Flujo de aprobación
  /**
   * `anulado`: EDP creado por error y anulado en Borrador o Enviado con
   * `anularEdpAction`. El documento se conserva como rastro, pero no cuenta en
   * totales, acumulados, retenciones ni libros, y no bloquea el siguiente EDP.
   */
  flujoEstado?:
    "borrador" | "enviado" | "aprobado_mandante" | "facturado" | "pagado" | "anulado";
  /** UID de quien anuló el EDP (solo si `flujoEstado === "anulado"`). */
  anuladoPor?: string;
  /** Instante ISO de la anulación. */
  anuladoEn?: string;
  /** Motivo de la anulación escrito por quien la hizo (5 a 500 caracteres). */
  motivoAnulacion?: string;

  creadoPor: string;
  /**
   * Cómo nació el EDP: `avance` (valorizado desde el avance físico de las
   * partidas) o `manual` (monto neto digitado). Lo escribe `crearEdpAction`;
   * ausente en los EDP creados antes de unificar la creación.
   */
  origen?: "avance" | "manual";
  /** Mandante de la cuenta por cobrar (EDP manual). Vacío o ausente: se usa el proyecto. */
  mandanteId?: string;
  _ts?: unknown;
}

// ── Notas de Crédito y Débito ────────────────────────────────────────────────
//
// Documentos tributarios electrónicos (DTE) que corrigen o modifican una
// factura ya emitida. Regulados por el SII (Res. Ex. 61/2017):
//
//   - Nota de Crédito (tipo 61): anula total o parcialmente una factura.
//     Genera un contra-asiento en el Libro de Ventas/Compras y reduce la
//     obligación IVA del periodo.
//
//   - Nota de Débito (tipo 56): recarga una factura (cobros adicionales,
//     diferencias de precio). Genera un asiento positivo.
//
// Ambas DEBEN referenciar la factura original por folio y fecha. Sin esa
// referencia, el SII rechaza la declaración del F29.

/**
 * Estado de un DTE emitido por el proveedor externo (ver `DATA_MODEL.md`,
 * integración de facturación electrónica).
 *  emitiendo → reclamado/enviado, sin folio confirmado (o resultado incierto)
 *  pendiente → emitido y enviado al SII, sin respuesta final
 *  aceptado / rechazado → respuesta del SII
 *  error     → el proveedor lo rechazó antes de emitirlo (sin folio)
 */
export type EstadoDTEDocumento =
  "emitiendo" | "pendiente" | "aceptado" | "rechazado" | "error";

/** Campos que agrega la emisión electrónica a facturas (`finanzas_facturacion`) y notas (`finanzas_notas_dte`). Todos opcionales: ausentes en documentos manuales. */
export interface CamposDTE {
  /** Folio asignado por el proveedor (CAF del emisor). */
  folioDTE?: number;
  /** Ruta autenticada de ObraPro para abrir el PDF (`/api/integraciones/sii-dte/pdf?...`). */
  urlPdfDTE?: string;
  estadoDTE?: EstadoDTEDocumento;
  /** Identificador de seguimiento (token) del proveedor. */
  trackIdDTE?: string;
  /** Tipo SII con que se emitió: 33, 34, 56 o 61. */
  tipoDTE?: 33 | 34 | 56 | 61;
  proveedorDTE?: string;
  ambienteDTE?: "sandbox" | "produccion";
  /** Estado crudo que informó el proveedor/SII en la última consulta. */
  dteEstadoProveedor?: string;
  /** Último error del proveedor (texto seguro, sin credenciales). */
  dteError?: string | null;
  /** Diferencia (±1 CLP) entre el monto registrado y el total del DTE por redondeo del IVA. */
  dteAjusteRedondeo?: number;
}

export type TipoNotaDTE = "nota_credito" | "nota_debito";

/**
 * Motivo legal de la corrección. Corresponde a los códigos del SII para el
 * campo "Tipo de documento de referencia" en el DTE electrónico.
 */
export type MotivoNotaCredito =
  /** Anulación total de la factura (la más frecuente) */
  | "anulacion_total"
  /** Corrección de monto (diferencia de precio, descuento posterior) */
  | "correccion_monto"
  /** Devolución de mercadería (parcial o total) */
  | "devolucion"
  /** Corrección de texto (RUT, razón social, giro — no afecta monto) */
  | "correccion_texto";

export type MotivoNotaDebito =
  /** Cobro adicional por diferencia de precio */
  | "diferencia_precio"
  /** Intereses por mora */
  | "intereses_mora"
  /** Corrección de monto previamente rebajado de más */
  | "correccion_rebaja";

export interface NotaDTE extends CamposDTE {
  id: string;
  organizationId: string;

  /**
   * Libro al que pertenece: `"compras"` si corrige una factura recibida (la NC
   * reduce el crédito fiscal), `"ventas"` si corrige una emitida (reduce el
   * débito). Se deriva de la factura referenciada al crear la nota; sin este
   * dato una NC de compra aparecería también en el Libro de Ventas.
   */
  ambito: "compras" | "ventas";

  // Clasificación
  tipo: TipoNotaDTE;
  motivo: MotivoNotaCredito | MotivoNotaDebito;

  // Documento propio
  folio: number | string;
  fechaEmision: string; // ISO 8601

  // Referencia a la factura original (obligatorio SII)
  facturaReferenciaId: string; // ID en Firestore de la factura original
  facturaReferenciaFolio: number | string;
  facturaReferenciaFecha: string; // ISO 8601

  // Montos
  montoNeto: number;
  montoIva: number;
  montoTotal: number;

  // Entidad (proveedor o cliente, copiado de la factura original)
  rutEntidad: string;
  razonSocial: string;

  // Glosa obligatoria: el SII la exige y es parte de la auditoría interna
  glosa: string;

  // Estado
  estado: "emitida" | "anulada";

  // Auditoría
  creadoPor: string; // uid
  _ts?: unknown; // Firestore serverTimestamp
}

export type NotaDTEInput = Omit<NotaDTE, "id" | "_ts">;

// ── Libro de Compras y Ventas ───────────────────────────────────────────────
//
// Estructura para el Libro de Compras (tipo 30 SII) y Libro de Ventas
// (tipo 33 SII) electrónicos. Agrupa facturas y notas del periodo mensual
// en el formato que el SII espera para el F29 y la declaración de IVA.
//
// NO es una colección de Firestore: se calcula al vuelo desde las facturas
// y notas ya existentes. Es un VIEW, no una tabla.

export type TipoMovimientoLibro =
  | "factura" // DTE 33 (afecta) o 34 (exenta)
  | "nota_credito" // DTE 61
  | "nota_debito" // DTE 56
  | "boleta"; // DTE 39/41

export interface LineaLibro {
  /** ID del documento origen (factura o nota) */
  documentoId: string;
  tipoDocumento: TipoMovimientoLibro;
  folio: number | string;
  fechaEmision: string;
  rutContraparte: string;
  razonSocial: string;
  montoExento: number;
  montoNeto: number;
  montoIva: number;
  montoTotal: number;
  /** true si es un movimiento que resta (nota de crédito) */
  esAnulacion: boolean;
}

export interface LibroResumen {
  /** "compras" | "ventas" */
  tipo: "compras" | "ventas";
  /** Periodo mensual YYYY-MM */
  periodo: string;
  lineas: LineaLibro[];
  // Totales calculados
  totalExento: number;
  totalNeto: number;
  totalIva: number;
  totalGeneral: number;
  /** Cantidad de documentos incluidos */
  cantidadDocumentos: number;
}

// ── F29 Resumen Tributario ──────────────────────────────────────────────────

export interface F29Resumen {
  mesCorte: string; // Formato YYYY-MM

  // Totales Brutos
  totalIvaDebito: number; // IVA de los Estados de Pago facturados (Ventas)
  totalIvaCredito: number; // IVA de los Gastos y Compras (Compras)

  // Posición Tributaria
  ivaAPagar: number; // Débito - Crédito (si es negativo, es remanente para el mes siguiente)
  remanenteMesAnterior: number;

  // Impuestos Adicionales
  tasaPPM: number; // Porcentaje Ej: 1.5%
  totalPPM: number; // Calculado sobre Ventas Netas
  totalRetencionesHonorarios: number; // Si hay boletas de honorarios

  // Final
  impuestoTotalDeterminado: number; // IVA a Pagar + PPM + Retenciones
}
