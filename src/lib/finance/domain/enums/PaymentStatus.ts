/**
 * Estado de pago o cobro de un documento financiero (Factura, Estado de Pago)
 */
export enum PaymentStatus {
  PENDIENTE = "PENDIENTE",
  PAGADO_PARCIAL = "PAGADO_PARCIAL",
  PAGADO_TOTAL = "PAGADO_TOTAL",
  VENCIDO = "VENCIDO"
}

/**
 * Estado del flujo de aprobación de una orden de compra
 */
export enum PurchaseOrderStatus {
  BORRADOR = "BORRADOR",
  EN_REVISION = "EN_REVISION",
  APROBADA = "APROBADA",
  RECHAZADA = "RECHAZADA",
  PARCIALMENTE_RECEPCIONADA = "PARCIALMENTE_RECEPCIONADA",
  RECEPCIONADA = "RECEPCIONADA",
  CERRADA = "CERRADA",
  ANULADA = "ANULADA"
}
