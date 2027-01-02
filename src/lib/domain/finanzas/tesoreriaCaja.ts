/**
 * Reglas puras de Tesorería (caja por facturas y conciliación de cartola).
 *
 * Funciones puras: se prueban con datos falsos, sin Firebase.
 */
import { montoFlujoFactura, type FacturaParaFlujo } from "@/lib/domain/finanzas/flujoCajaCobros";

/**
 * Fecha en que el dinero entró o salió de caja. Una factura pagada se cuenta
 * en el mes de su pago (`fechaPago`), no en el de su emisión: una factura
 * emitida en octubre y cobrada en noviembre es ingreso de noviembre. Las
 * facturas pagadas antes de que existiera `fechaPago` caen a la emisión.
 */
export function fechaMovimientoCaja(f: { fechaPago?: string; fechaEmision: string }): string {
  return f.fechaPago || f.fechaEmision || "";
}

/**
 * ¿El monto de una línea de la cartola calza con la factura? Se acepta el
 * total de la factura o lo que realmente entra a caja: una factura de EDP la
 * paga el mandante por su líquido (total menos retención de garantía), así
 * que el abono del banco nunca coincide con el total.
 */
export function calzaMontoCartola(f: FacturaParaFlujo, montoAbs: number): boolean {
  return f.monto === montoAbs || montoFlujoFactura(f) === montoAbs;
}
