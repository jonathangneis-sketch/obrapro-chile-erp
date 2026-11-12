/**
 * Cuentas por cobrar consolidadas: facturas emitidas + estados de pago
 * aprobados que todavía no se facturan.
 *
 * Un EDP aprobado genera su cuenta por cobrar (`edpToCxc`). Cuando ese EDP se
 * factura, la factura pasa a ser el documento cobrable y la cuenta del EDP
 * queda cubierta por ella. Antes ambas se sumaban y el total por cobrar
 * mostraba la misma deuda dos veces.
 */
export interface FilaCobrable {
  id: string;
  origen: "Factura" | "EDP Proyecto";
  /** EDP que origina la fila (en facturas: el EDP facturado, si lo hay). */
  edpId?: string;
  /** Solo facturas: anulada = fuera del circuito, no cubre al EDP. */
  anulada?: boolean;
}

export function consolidarCuentasPorCobrar<T extends FilaCobrable>(facturas: T[], cuentasEdp: T[]): T[] {
  const edpsFacturados = new Set(
    facturas.filter((f) => f.edpId && !f.anulada).map((f) => f.edpId as string),
  );
  return [
    ...facturas.filter((f) => !f.anulada),
    ...cuentasEdp.filter((c) => !c.edpId || !edpsFacturados.has(c.edpId)),
  ];
}
