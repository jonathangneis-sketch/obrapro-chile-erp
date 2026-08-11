/**
 * Estados propios del SII (Servicio de Impuestos Internos de Chile)
 */
export enum DTEStatusSII {
  PENDIENTE_ENVIO = "PENDIENTE_ENVIO",
  ACEPTADO = "ACEPTADO",
  ACEPTADO_CON_REPAROS = "ACEPTADO_CON_REPAROS",
  RECHAZADO = "RECHAZADO"
}

/**
 * Estados comerciales de un documento (Factura, Estado de Pago)
 */
export enum CommercialStatus {
  BORRADOR = "BORRADOR",
  EMITIDO = "EMITIDO",
  APROBADO_COMERCIALMENTE = "APROBADO_COMERCIALMENTE",
  RECHAZADO_COMERCIALMENTE = "RECHAZADO_COMERCIALMENTE",
  CEDIDO_FACTORING = "CEDIDO_FACTORING", // Muy común en construcción
  ANULADO = "ANULADO"
}
