export type EspecialidadSubcontrato =
  | "clima"
  | "ascensores"
  | "pintura"
  | "estructura"
  | "electrico"
  | "sanitario"
  | "terminaciones"
  | "movimiento_tierra"
  | "otro";

export type EstadoAprobacion =
  | "recibido"
  | "vb_terreno"
  | "vb_prevencion"
  | "vb_finanzas"
  | "pagado"
  | "rechazado";

export interface Subcontrato {
  id: string; // id determinístico `{projectId}__{RUT}` (ver subcontratoId())
  /** RUT normalizado de la empresa subcontratista (sin puntos). Ausente en contratos antiguos. */
  rut?: string;
  organizationId: string;
  projectId: string;

  razonSocial: string;
  especialidad: EspecialidadSubcontrato;

  // Financiero
  montoContratoNeto: number;
  porcentajeRetencionGarantia: number; // Típicamente 5%

  // Compliance Legal (Bloqueadores de Pago en Chile)
  tieneF30AlDia: boolean; // Certificado de Antecedentes Laborales
  tieneF30_1AlDia: boolean; // Certificado de Cumplimiento Laboral (Leyes sociales pagadas)
  vencimientoF30?: string; // ISO 8601

  // Auditoría
  creadoPor: string;
  _ts?: unknown;
}

export interface AprobacionPago {
  id: string; // ID Firestore
  organizationId: string;
  projectId: string;

  // Relaciones
  subcontratoId: string; // RUT del subcontratista
  estadoDePagoId?: string; // Si está atado a un EDP interno

  // Detalle del cobro
  montoNetoCobrado: number;
  montoIva: number;
  montoTotal: number;
  retencionAplicada: number;
  montoLiquido: number;

  // Flujo Kanban
  estadoActual: EstadoAprobacion;

  // Trazabilidad de Firmas Digitales
  firmaTerreno?: { uid: string; fecha: string };
  firmaPrevencion?: { uid: string; fecha: string };
  firmaFinanzas?: { uid: string; fecha: string };

  descripcion: string;
  urlDocumentoCobro?: string; // PDF Factura o EDP

  _ts?: unknown;
}
