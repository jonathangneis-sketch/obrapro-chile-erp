/**
 * OBRAPRO CHILE — Retenciones de garantía de EDP
 *
 * La retención de garantía se descuenta del EDP (normalmente 5% o 10% del
 * neto) y se devuelve al cierre de la obra, contra acta de recepción o
 * liberación de garantía. ObraPro no fija ese plazo ni lo deduce: registra el
 * hecho cuando el usuario lo confirma con respaldo documental.
 *
 * Este módulo es lógica pura (sin Firebase ni React) para que el resumen y las
 * reglas de elegibilidad se prueben sin infraestructura.
 */

export interface EdpConRetencion {
  montoRetencionGarantia?: number | null;
  retencionDevuelta?: boolean;
}

export interface ResumenRetencionesGarantia {
  /** Suma de todas las retenciones registradas en los EDP. */
  totalRetenido: number;
  /** Retenciones ya devueltas. */
  totalDevuelto: number;
  /** Retenciones retenidas y aún no devueltas. */
  saldoPendiente: number;
  /** EDP con retención > 0. */
  documentosConRetencion: number;
  /** EDP con retención > 0 y devolución pendiente. */
  documentosPendientes: number;
}

function monto(valor: number | null | undefined): number {
  return typeof valor === "number" && Number.isFinite(valor) && valor > 0
    ? Math.round(valor)
    : 0;
}

/** Resumen de retenciones de una lista de EDP de una misma obra. */
export function resumenRetencionesGarantia(
  edps: readonly EdpConRetencion[],
): ResumenRetencionesGarantia {
  const resumen: ResumenRetencionesGarantia = {
    totalRetenido: 0,
    totalDevuelto: 0,
    saldoPendiente: 0,
    documentosConRetencion: 0,
    documentosPendientes: 0,
  };

  for (const edp of edps) {
    const retenido = monto(edp.montoRetencionGarantia);
    if (retenido === 0) continue;

    resumen.totalRetenido += retenido;
    resumen.documentosConRetencion += 1;

    if (edp.retencionDevuelta === true) {
      resumen.totalDevuelto += retenido;
    } else {
      resumen.saldoPendiente += retenido;
      resumen.documentosPendientes += 1;
    }
  }

  return resumen;
}

/**
 * Solo se puede devolver la retención de un EDP ya facturado, con monto
 * retenido mayor que cero y que no haya sido devuelta antes. Un EDP aprobado
 * pero no facturado todavía no retuvo dinero real.
 */
export function puedeRegistrarDevolucionRetencion(edp: {
  facturado?: boolean;
  montoRetencionGarantia?: number | null;
  retencionDevuelta?: boolean;
}): boolean {
  return (
    edp.facturado === true &&
    monto(edp.montoRetencionGarantia) > 0 &&
    edp.retencionDevuelta !== true
  );
}

/**
 * Valida una fecha YYYY-MM-DD real (no acepta 2026-02-31). No impone plazos:
 * la fecha la decide el usuario según el acta o la liberación de garantía.
 */
export function validarFechaDevolucion(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const d = new Date(anio, mes - 1, dia);
  return (
    d.getFullYear() === anio &&
    d.getMonth() === mes - 1 &&
    d.getDate() === dia
  );
}
