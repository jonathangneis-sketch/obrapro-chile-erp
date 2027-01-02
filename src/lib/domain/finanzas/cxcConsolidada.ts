/**
 * Cuentas por cobrar consolidadas: facturas emitidas + estados de pago
 * aprobados que todavía no se facturan.
 *
 * Un EDP aprobado genera su cuenta por cobrar (`edpToCxc`). Cuando ese EDP se
 * factura, la factura pasa a ser el documento cobrable y la cuenta del EDP
 * queda cubierta por ella. Antes ambas se sumaban y el total por cobrar
 * mostraba la misma deuda dos veces.
 */
import { montoEsperadoCobro } from "@/lib/domain/finanzas/cobroEdp";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import {
  calcularResumenCobranza,
  type ResumenCobranza,
} from "@/lib/domain/finanzas/vencimientoCobranza";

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

/** Fila con lo necesario para saber si está vencida. */
export interface FilaCobranza extends FilaCobrable {
  monto: number;
  /** Facturas: vencimiento. EDP: emisión (se le suma el plazo legal). */
  fecha: string;
  cobrado: boolean;
}

/** Lo que se lee de `finanzas_facturacion`. */
export interface FacturaCobranza {
  id: string;
  tipo?: string;
  estado?: string;
  monto?: number;
  /** Factura de un EDP: líquido a cobrar y retención de garantía que el mandante guarda. */
  montoLiquidoCobro?: number;
  montoRetencionGarantia?: number;
  fechaVencimiento?: string;
  edpId?: string;
  /** Estado del DTE electrónico, si se emitió por el proveedor. */
  estadoDTE?: string;
}

/**
 * Una factura cuyo DTE falló antes de emitirse (`error`) o que el SII rechazó
 * no es un documento cobrable: el mandante no la reconoce. Se trata como
 * anulada (mismo criterio que el Libro de Ventas) y, si era de un EDP, la
 * cuenta del EDP vuelve a mostrarse como lo que sigue por cobrar.
 */
export function facturaFueraDeCobro(f: Pick<FacturaCobranza, "estado" | "estadoDTE">): boolean {
  return f.estado === "Anulada" || f.estadoDTE === "error" || f.estadoDTE === "rechazado";
}

/** Lo que se lee de `cuentas_por_cobrar`. */
export interface CuentaEdpCobranza {
  id: string;
  edpId?: string;
  estadoCobranza?: string;
  fechaEmisionCxC?: string;
  montoTotal?: number;
  montoNeto?: number;
  monto?: number;
  montoLiquidoAPagar?: number;
  montoRetencionGarantia?: number;
}

/**
 * Separa lo exigible hoy de la retención de garantía, que se cobra al cierre de
 * la obra. Usa la misma regla que el flujo de caja (`montoEsperadoCobro`): antes
 * esta pantalla sumaba el total con la retención incluida y no calzaba con él.
 */
function separarRetencion(total: number, montos: Parameters<typeof montoEsperadoCobro>[0]) {
  const monto = montoEsperadoCobro(montos);
  return { monto, retencion: Math.max(0, total - monto) };
}

export const esFacturaEmitida = (f: { tipo?: string }): boolean => contieneTexto(f.tipo, "emitida");

export function facturaACobranza(f: FacturaCobranza) {
  return {
    id: f.id,
    origen: "Factura" as const,
    ...separarRetencion(f.monto ?? 0, f),
    fecha: f.fechaVencimiento ?? "",
    cobrado: f.estado === "Pagada",
    edpId: f.edpId,
    anulada: facturaFueraDeCobro(f),
  };
}

export function cuentaEdpACobranza(c: CuentaEdpCobranza) {
  return {
    id: c.id,
    origen: "EDP Proyecto" as const,
    ...separarRetencion(c.montoTotal ?? c.montoNeto ?? c.monto ?? 0, {
      montoTotal: c.montoTotal ?? c.montoNeto,
      monto: c.monto,
      montoRetencionGarantia: c.montoRetencionGarantia,
      edpMontoLiquidoAPagar: c.montoLiquidoAPagar,
    }),
    fecha: c.fechaEmisionCxC ?? "",
    cobrado: c.estadoCobranza === "cobrado",
    edpId: c.edpId,
  };
}

/**
 * Resumen de cobranza sobre filas ya consolidadas. La factura trae su
 * vencimiento; la cuenta de un EDP solo su emisión (rige el plazo legal).
 */
export function resumirFilasCobranza(filas: FilaCobranza[], hoy?: Date): ResumenCobranza {
  return calcularResumenCobranza(
    filas.map((f) => ({
      monto: f.monto,
      cobrado: f.cobrado,
      ...(f.origen === "Factura"
        ? { fechaVencimiento: f.fecha || undefined }
        : { fechaEmision: f.fecha || undefined }),
    })),
    hoy,
  );
}

/**
 * Documentos por cobrar en mora: la misma cifra que muestra «Cuentas por
 * cobrar». El inicio contaba solo facturas y omitía los EDP sin facturar.
 */
export function contarCobrosVencidos(
  facturas: FacturaCobranza[],
  cuentas: CuentaEdpCobranza[],
  hoy?: Date,
): number {
  return resumirFilasCobranza(
    consolidarCuentasPorCobrar<FilaCobranza>(
      facturas.filter(esFacturaEmitida).map(facturaACobranza),
      cuentas.map(cuentaEdpACobranza),
    ),
    hoy,
  ).cantidadVencida;
}
