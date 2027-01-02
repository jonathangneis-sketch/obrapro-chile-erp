import { ivaDesdeNeto } from "@/lib/domain/financial/money";

/**
 * El embudo (oportunidades) guarda el monto estimado NETO, y la propuesta pide
 * el «Monto total con IVA». Al crear la propuesta desde una oportunidad, el
 * neto se convierte a total con IVA con la misma función que usa
 * `PropuestaForm` (antes se cargaba el neto como si fuera el total).
 */
export function totalConIvaDesdeNetoOportunidad(netoTexto: string | null | undefined): number | undefined {
  const neto = Number(netoTexto ?? 0);
  if (!Number.isFinite(neto) || neto <= 0) return undefined;
  return neto + ivaDesdeNeto(neto);
}
