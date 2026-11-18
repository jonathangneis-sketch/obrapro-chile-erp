/**
 * Montos de un Estado de Pago (EDP): neto, IVA, retención de garantía pactada y líquido.
 * Fuente única; redondeo al peso entero con `roundMoney`.
 */
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { roundMoney } from "@/lib/domain/financial/money";

export interface MontosEdp {
  neto: number;
  iva: number;
  total: number;
  retencion: number;
  liquido: number;
}

export function calcularMontosEdp(
  neto: number,
  porcentajeRetencion: number | null | undefined,
  afectaIva = true,
): MontosEdp {
  const n = roundMoney(neto);
  const iva = afectaIva ? roundMoney(n * IVA_TASA) : 0;
  const total = n + iva;
  const retencion = roundMoney((n * (porcentajeRetencion ?? 0)) / 100);
  return { neto: n, iva, total, retencion, liquido: total - retencion };
}
