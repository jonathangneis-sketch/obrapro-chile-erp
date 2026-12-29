/**
 * Cuentas por cobrar consolidadas: facturas emitidas + estados de pago
 * aprobados que todavía no se facturan.
 *
 * Un EDP aprobado genera su cuenta por cobrar (`edpToCxc`). Cuando ese EDP se
 * factura, la factura pasa a ser el documento cobrable y la cuenta del EDP
 * queda cubierta por ella. Antes ambas se sumaban y el total por cobrar
 * mostraba la misma deuda dos veces.
 */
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
  fechaVencimiento?: string;
  edpId?: string;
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
}

export const esFacturaEmitida = (f: { tipo?: string }): boolean => contieneTexto(f.tipo, "emitida");

export function facturaACobranza(f: FacturaCobranza) {
  return {
    id: f.id,
    origen: "Factura" as const,
    monto: f.monto ?? 0,
    fecha: f.fechaVencimiento ?? "",
    cobrado: f.estado === "Pagada",
    edpId: f.edpId,
    anulada: f.estado === "Anulada",
  };
}

export function cuentaEdpACobranza(c: CuentaEdpCobranza) {
  return {
    id: c.id,
    origen: "EDP Proyecto" as const,
    monto: c.montoTotal ?? c.montoNeto ?? c.monto ?? 0,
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
