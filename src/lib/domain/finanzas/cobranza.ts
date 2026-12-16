/**
 * Cobranza: facturas emitidas vencidas y aún sin cobrar. Pura (sin Firebase):
 * la usa el cron `/api/cron/cobranza`.
 */
import { esFechaISOReal } from "@/lib/domain/finanzas/cobroEdp";
import { montoFlujoFactura } from "@/lib/domain/finanzas/flujoCajaCobros";

export interface FacturaParaCobranza {
  tipo?: unknown;
  estado?: unknown;
  monto?: unknown;
  montoLiquidoCobro?: unknown;
  montoRetencionGarantia?: unknown;
  fechaVencimiento?: unknown;
  esProyectado?: unknown;
}

export interface ResumenCobranza {
  cantidad: number;
  /** Suma de lo que falta cobrar (líquido: sin la retención de garantía). */
  monto: number;
  /** Días de atraso de la factura más antigua. */
  diasMayorAtraso: number;
}

const diasEntre = (desdeISO: string, hastaISO: string): number => {
  const [a, m, d] = desdeISO.split("-").map(Number);
  const [a2, m2, d2] = hastaISO.split("-").map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a, m - 1, d)) / 86_400_000);
};

/**
 * Facturas emitidas, pendientes y con vencimiento ANTERIOR a hoy. Las
 * anuladas, las pagadas, las recibidas (cuentas por pagar), las proyecciones y
 * las de fecha ilegible no cuentan. No descuenta notas de crédito.
 */
export function resumenFacturasVencidas(
  facturas: FacturaParaCobranza[],
  hoyISO: string,
): ResumenCobranza {
  let cantidad = 0;
  let monto = 0;
  let diasMayorAtraso = 0;
  for (const f of facturas) {
    if (f.esProyectado === true) continue;
    if (f.estado !== "Pendiente") continue;
    if (!String(f.tipo ?? "").toLowerCase().startsWith("emitida")) continue;
    const venc = f.fechaVencimiento;
    if (!esFechaISOReal(venc) || venc >= hoyISO) continue;
    const total = typeof f.monto === "number" && Number.isFinite(f.monto) ? f.monto : 0;
    const liquido = montoFlujoFactura({
      tipo: "Emitida",
      monto: total,
      montoLiquidoCobro: typeof f.montoLiquidoCobro === "number" ? f.montoLiquidoCobro : undefined,
      montoRetencionGarantia:
        typeof f.montoRetencionGarantia === "number" ? f.montoRetencionGarantia : undefined,
    });
    cantidad++;
    monto += liquido;
    diasMayorAtraso = Math.max(diasMayorAtraso, diasEntre(venc, hoyISO));
  }
  return { cantidad, monto: Math.round(monto), diasMayorAtraso };
}
