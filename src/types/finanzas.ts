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
