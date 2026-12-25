/**
 * Reglas puras del cobro de un estado de pago (EDP): cuánto debería llegar al
 * banco y si un abono lo cubre. Sin Firebase: se prueba con datos falsos y lo
 * usa la acción de servidor `registrarCobroEdpAction`.
 */

/** Roles que pueden registrar un cobro: espejo de `finanzas_facturacion` en firestore.rules. */
export const ROLES_COBRO_EDP = ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"] as const;

/** Diferencia aceptada entre lo esperado y lo abonado (redondeos de IVA), en pesos. */
export const TOLERANCIA_COBRO = 1;

const numero = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export interface MontosCobro {
  /** Líquido de la factura (total menos retención de garantía), si el documento lo trae. */
  montoLiquidoCobro?: unknown;
  /** Total de la factura o de la cuenta por cobrar. */
  monto?: unknown;
  montoTotal?: unknown;
  /** Retención de garantía que el mandante no paga todavía. */
  montoRetencionGarantia?: unknown;
  /** Líquido que dejó el EDP al crearse (respaldo para documentos antiguos). */
  edpMontoLiquidoAPagar?: unknown;
}

/**
 * Lo que el mandante debe transferir: el líquido (la retención se devuelve al
 * cierre de la obra). Orden de preferencia: líquido del documento, total menos
 * retención, líquido del EDP, total. Un documento antiguo sin retención cobra
 * el total, como antes.
 */
export function montoEsperadoCobro(m: MontosCobro): number {
  const liquido = numero(m.montoLiquidoCobro);
  if (liquido !== null && liquido > 0) return liquido;
  // `montoTotal` es el total CON IVA; en la cuenta por cobrar de un EDP `monto` es el neto cobrado.
  // Esperar el neto dejaba un abono sin IVA marcado como "completo" (faltaban 19 %). Si hay
  // `montoTotal`, manda; `monto` es el respaldo de documentos antiguos que solo traen ese campo.
  const total = numero(m.montoTotal) ?? numero(m.monto) ?? 0;
  const retencion = numero(m.montoRetencionGarantia);
  if (total > 0 && retencion !== null && retencion > 0 && retencion < total) return total - retencion;
  const liquidoEdp = numero(m.edpMontoLiquidoAPagar);
  if (liquidoEdp !== null && liquidoEdp > 0) return liquidoEdp;
  return total;
}

export interface EvaluacionCobro {
  completo: boolean;
  /** Lo que falta por cobrar (0 si está completo). */
  saldoPendiente: number;
}

/**
 * ¿El abono cubre el cobro? Sin monto informado se asume cobro completo (es lo
 * que significa «marcar como cobrada»); con monto, un abono menor al esperado
 * es parcial y NO debe dejar pagada ni la factura ni el EDP.
 */
export function evaluarCobro(esperado: number, montoCobrado?: unknown): EvaluacionCobro {
  const abono = numero(montoCobrado);
  if (abono === null || esperado <= 0) return { completo: true, saldoPendiente: 0 };
  if (abono + TOLERANCIA_COBRO >= esperado) return { completo: true, saldoPendiente: 0 };
  return { completo: false, saldoPendiente: Math.round(esperado - Math.max(abono, 0)) };
}

/** Fecha `YYYY-MM-DD` real del calendario. */
export function esFechaISOReal(f: unknown): f is string {
  if (typeof f !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  const [a, m, d] = f.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Identificador seguro para armar rutas de Firestore (sin barras ni vacíos). */
export function esIdDocumentoSeguro(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(v);
}
