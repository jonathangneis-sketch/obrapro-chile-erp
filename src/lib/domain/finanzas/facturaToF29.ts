export interface FacturaEmitida {
  id: string;
  organizationId: string;
  montoNeto: number;
  montoIVA: number;
  montoTotal: number;
  estado: "borrador" | "emitida_sii";
  mesContable: string; // YYYY-MM
}

export interface RegistroF29Mes {
  organizationId: string;
  mesContable: string;
  ivaDebitoTotal: number;
  baseImponibleTotal: number;
}

/**
 * Función que actualiza el estado del F29 del mes en memoria
 * al emitir una factura (el estado real viviría en BD).
 */
export function acumularFacturaEnF29(
  f29Actual: RegistroF29Mes | null,
  factura: FacturaEmitida,
): RegistroF29Mes {
  if (factura.estado !== "emitida_sii") {
    throw new Error("Solo facturas emitidas en el SII afectan el F29");
  }

  const base: RegistroF29Mes = f29Actual || {
    organizationId: factura.organizationId,
    mesContable: factura.mesContable,
    ivaDebitoTotal: 0,
    baseImponibleTotal: 0,
  };

  return {
    ...base,
    ivaDebitoTotal: base.ivaDebitoTotal + factura.montoIVA,
    baseImponibleTotal: base.baseImponibleTotal + factura.montoNeto,
  };
}
