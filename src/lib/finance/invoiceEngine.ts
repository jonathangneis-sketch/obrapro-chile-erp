export interface InvoiceInput {
  montoNeto: number;
  tasaIva: number;
  retencion: number;
}

export interface InvoiceResult {
  montoNeto: number;
  tasaIva: number;
  montoIva: number;
  retencion: number;
  montoRetencion: number;
  montoTotal: number;
}

export function calcularFactura(input: InvoiceInput): InvoiceResult {
  const montoIva = Math.round(input.montoNeto * input.tasaIva);
  const montoRetencion = Math.round(input.montoNeto * input.retencion);

  // Total = Neto + IVA - Retenciones
  const montoTotal = input.montoNeto + montoIva - montoRetencion;

  return {
    montoNeto: input.montoNeto,
    tasaIva: input.tasaIva,
    montoIva,
    retencion: input.retencion,
    montoRetencion,
    montoTotal,
  };
}
