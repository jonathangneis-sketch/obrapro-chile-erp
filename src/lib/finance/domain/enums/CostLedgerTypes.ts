/**
 * ObraPro Chile — Cost Ledger · Tipos de Dominio
 *
 * Todos los enums utilizados por CostLedgerEntry.
 * Se definen aquí para no contaminar TransactionType.ts existente.
 */

/**
 * Tipo de movimiento financiero en el Ledger.
 * Cada valor representa un estado distinto del dinero en la obra.
 */
export enum CostEntryType {
  /** OC aprobada — dinero comprometido, material aún no recibido */
  COMPROMETIDO = 'COMPROMETIDO',
  /** Material consumido / HH liquidadas / equipo imputado — costo real ejecutado */
  INCURRIDO = 'INCURRIDO',
  /** Pago emitido con evidencia de transferencia/cheque — dinero salido */
  PAGADO = 'PAGADO',
  /** Ajuste manual al forecast/EAC por el jefe de obra */
  FORECAST_AJUSTE = 'FORECAST_AJUSTE',
}

/**
 * Categoría de costo.
 * Alineado con CostCategory del dominio existente.
 * Se mantiene como enum separado para no modificar TransactionType.ts (open-closed).
 */
export enum CostEntryCategory {
  MATERIALES = 'MATERIALES',
  MANO_OBRA = 'MANO_OBRA',
  SUBCONTRATO = 'SUBCONTRATO',
  EQUIPOS = 'EQUIPOS',
  INDIRECTO = 'INDIRECTO',
}

/**
 * Tipo de documento origen que generó el movimiento.
 * Permite trazabilidad completa del CostLedgerEntry.
 */
export enum CostEntryOriginType {
  OC = 'OC',                         // Orden de Compra aprobada
  RECEPCION = 'RECEPCION',           // Recepción de materiales en bodega
  SALIDA_BODEGA = 'SALIDA_BODEGA',   // Retiro de material de bodega para la obra
  LIQUIDACION = 'LIQUIDACION',       // Liquidación de remuneraciones (costo empresa)
  FACTURA = 'FACTURA',               // Factura recibida de proveedor
  PAGO = 'PAGO',                     // Pago emitido
  USO_EQUIPO = 'USO_EQUIPO',         // Uso/imputación de activo/maquinaria
  AJUSTE_MANUAL = 'AJUSTE_MANUAL',   // Corrección manual autorizada
  REVERSA = 'REVERSA',               // Compensación de una entrada anterior
}
