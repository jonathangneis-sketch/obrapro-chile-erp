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

  // Financiero
  porcentajeAvanceAcumulado: number;

  montoNetoCobrado: number;
  montoIvaCobrado: number;
  montoTotalCobrado: number;

  // Retenciones
  porcentajeRetencionGarantia: number; // Ej: 5 o 10
  montoRetencionGarantia: number;

  montoLiquidoAPagar: number; // Lo que realmente transfiere el mandante

  // Tributario
  facturado: boolean;
  folioFacturaVenta?: number | string;
  estadoPago: "pagado" | "pendiente" | "vencido";

  // Flujo de aprobación
  flujoEstado?:
    | "borrador"
    | "enviado"
    | "aprobado_mandante"
    | "facturado"
    | "pagado";

  creadoPor: string;
  _ts?: unknown;
}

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
