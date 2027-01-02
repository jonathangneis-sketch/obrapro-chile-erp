/**
 * Ingresos del flujo de caja que vienen de los estados de pago (EDP).
 *
 * El flujo leía solo las facturas, así que (a) un EDP aprobado y aún no
 * facturado no figuraba y (b) cada factura de EDP entraba por su total con
 * IVA, aunque el mandante retiene la garantía hasta el cierre de la obra.
 *
 * Funciones puras: se prueban con datos falsos, sin Firebase.
 */
import { esFechaISOReal, montoEsperadoCobro } from "@/lib/domain/finanzas/cobroEdp";

const esEmitida = (tipo: unknown) => String(tipo ?? "").toLowerCase().startsWith("emitida");

export interface FacturaParaFlujo {
  tipo: string;
  monto: number;
  montoLiquidoCobro?: number;
  montoRetencionGarantia?: number;
}

/**
 * Monto que entra (o sale) de caja por una factura. Una factura emitida se
 * cuenta por su líquido (total menos retención de garantía) cuando el dato
 * existe; sin el dato, por su total, como antes. Las recibidas no cambian.
 */
export function montoFlujoFactura(f: FacturaParaFlujo): number {
  if (!esEmitida(f.tipo)) return f.monto;
  return montoEsperadoCobro({
    montoLiquidoCobro: f.montoLiquidoCobro,
    monto: f.monto,
    montoRetencionGarantia: f.montoRetencionGarantia,
  });
}

export interface CuentaEdpParaFlujo {
  id: string;
  edpId?: string;
  numeroEdp?: number | null;
  nombreCorto?: string | null;
  monto?: number;
  montoTotal?: number;
  montoNeto?: number;
  montoLiquidoAPagar?: number;
  montoRetencionGarantia?: number;
  estadoCobranza?: string;
  /** Fecha estimada de pago (YYYY-MM-DD), solo si alguien la registró. */
  fechaPagoEstimada?: string;
}

export interface FacturaCubreEdp {
  edpId?: string;
  estado: string;
  estadoDTE?: string;
}

/**
 * Factura emitida que NO se cobra: anulada, o con DTE fallido (`error`) o
 * rechazado por el SII. Mismo criterio que CxC (`facturaFueraDeCobro`) y el
 * Libro de Ventas: el mandante no la reconoce como documento.
 */
export function facturaNoCobrable(f: { estado?: string; estadoDTE?: string }): boolean {
  return f.estado === "Anulada" || f.estadoDTE === "error" || f.estadoDTE === "rechazado";
}

export interface IngresoEdpEsperado {
  id: string;
  referencia: string;
  entidad: string;
  /** Líquido esperado (ya sin la retención de garantía cuando el dato existe). */
  monto: number;
  /** Retención de garantía que NO entra con este cobro (0 si el dato no existe). */
  retencion: number;
  /** Fecha estimada de pago registrada; null = sin fecha (no se inventa). */
  fecha: string | null;
}

/**
 * EDP aprobados sin facturar ni cobrar: ingreso ESPERADO, distinto de una
 * factura emitida. Un EDP que ya tiene factura vigente se cuenta por la
 * factura (misma regla de `consolidarCuentasPorCobrar`), y los cobrados no
 * entran.
 */
export function ingresosEdpEsperados(
  cuentas: CuentaEdpParaFlujo[],
  facturas: FacturaCubreEdp[],
): IngresoEdpEsperado[] {
  const edpsConFactura = new Set(
    facturas.filter((f) => f.edpId && !facturaNoCobrable(f)).map((f) => f.edpId as string),
  );
  const salida: IngresoEdpEsperado[] = [];
  for (const c of cuentas) {
    if (c.estadoCobranza === "cobrado") continue;
    if (c.edpId && edpsConFactura.has(c.edpId)) continue;
    const total = c.montoTotal ?? c.monto ?? c.montoNeto ?? 0;
    const monto = montoEsperadoCobro({
      monto: total,
      montoRetencionGarantia: c.montoRetencionGarantia,
      edpMontoLiquidoAPagar: c.montoLiquidoAPagar,
    });
    if (!(monto > 0)) continue;
    const retencion = Math.max(0, total - monto);
    salida.push({
      id: c.id,
      referencia: c.numeroEdp ? `EDP N°${c.numeroEdp}` : "EDP",
      entidad: c.nombreCorto ?? "Proyecto sin nombre",
      monto,
      retencion,
      fecha: esFechaISOReal(c.fechaPagoEstimada) ? c.fechaPagoEstimada : null,
    });
  }
  return salida;
}
