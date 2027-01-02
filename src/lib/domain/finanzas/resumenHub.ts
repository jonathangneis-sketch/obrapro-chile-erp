/**
 * Resumen de facturación del inicio de Finanzas (hub).
 *
 * "Vencidas" separa lo que te deben (facturas emitidas vencidas) de lo que
 * debes (recibidas vencidas). Antes se sumaba todo en un solo monto: $1 M por
 * cobrar y $1 M por pagar se mostraban como "$2 M vencidos", una cifra sin
 * sentido que además no calzaba con el KPI de Cuentas por cobrar.
 *
 * Función pura: se prueba con datos falsos, sin Firebase.
 */
import { esFechaVencida } from "@/lib/utils/fechaChile";

export interface FacturaResumenHub {
  tipo?: string;
  estado?: string;
  monto: number;
  fechaVencimiento?: string;
}

export interface ResumenHub {
  pendientesCobro: number;
  pendientesPago: number;
  /** Cantidad de facturas vencidas (cobro + pago). */
  vencidas: number;
  /** Monto vencido de facturas emitidas (por cobrar). */
  montoVencidoCobro: number;
  /** Monto vencido de facturas recibidas (por pagar). */
  montoVencidoPago: number;
}

export const RESUMEN_HUB_VACIO: ResumenHub = {
  pendientesCobro: 0,
  pendientesPago: 0,
  vencidas: 0,
  montoVencidoCobro: 0,
  montoVencidoPago: 0,
};

export function calcularResumenHub(facturas: FacturaResumenHub[], hoy: Date = new Date()): ResumenHub {
  const inicio = new Date(hoy);
  inicio.setHours(0, 0, 0, 0);
  const r = { ...RESUMEN_HUB_VACIO };
  for (const f of facturas) {
    // Sin tipo no se sabe si se cobra o se paga: Facturación la muestra como "Sin tipo".
    if (f.estado !== "Pendiente" || !f.tipo) continue;
    const esCobro = f.tipo.toLowerCase().startsWith("emitida");
    if (esCobro) r.pendientesCobro += 1;
    else r.pendientesPago += 1;
    if (esFechaVencida(f.fechaVencimiento, inicio)) {
      r.vencidas += 1;
      if (esCobro) r.montoVencidoCobro += f.monto;
      else r.montoVencidoPago += f.monto;
    }
  }
  return r;
}
