/**
 * Interface base para todo evento de dominio en el ERP.
 * Garantiza que todo evento tenga los campos obligatorios para trazabilidad
 * e inmutabilidad (Event Sourcing).
 */
export interface DomainEvent<T = unknown> {
  readonly eventId: string;
  readonly eventType: string;
  readonly occurredAt: Date;
  readonly actorId: string;        // ID del usuario o 'SYSTEM' que inició la acción
  readonly correlationId?: string; // Identificador del flujo de negocio (Ej: OC -> Factura -> Pago)
  readonly causationId: string;    // ID del evento o comando que causó este evento
  readonly aggregateId: string;    // Identificador del agregado afectado
  readonly aggregateType: string;  // Tipo de agregado (Ej: 'PurchaseOrder', 'Invoice')
  readonly version: number;        // Versión del agregado tras aplicar el evento
  readonly payload: T;             // Los datos específicos del evento
}
