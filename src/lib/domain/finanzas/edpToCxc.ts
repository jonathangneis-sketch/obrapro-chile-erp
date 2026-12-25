export interface EstadoDePago {
  id: string;
  proyectoId: string;
  monto: number;
  /** Requeridos para que el registro sea legible en finanzas/cxc — ver nota abajo. */
  numeroEdp?: number;
  nombreCorto?: string;
  montoNeto?: number;
  montoTotal?: number;
  /** Retención de garantía y líquido del EDP: el flujo de caja los descuenta del ingreso esperado. */
  montoRetencionGarantia?: number;
  montoLiquidoAPagar?: number;
  [key: string]: unknown;
}

/**
 * Convierte un EDP aprobado por el mandante en una Cuenta por Cobrar (CxC).
 *
 * ⚠ BUG CRÍTICO CORREGIDO (jul-2026): la versión anterior era un "stub
 * temporal" que devolvía solo {edpId, proyectoId, mandanteId, monto}. La
 * pantalla que lee estos registros (src/app/dashboard/finanzas/cxc/page.tsx,
 * subscribeCuentasPorCobrar) espera claves DISTINTAS: `numeroEdp`,
 * `nombreCorto`, `projectId` (no "proyectoId"), `montoTotal`/`montoNeto` (no
 * "monto") y `fechaEmisionCxC`. Como ninguna de esas claves existía en el
 * documento escrito, cada Cuenta por Cobrar creada al aprobar un EDP aparecía
 * en el dashboard de Cuentas por Cobrar con monto $0 y la etiqueta "Proyecto
 * undefined" — dinero real (facturación aprobada por el mandante)
 * desaparecía visualmente del control de cobranza. Se corrige para escribir
 * las claves reales que la pantalla consume.
 */
export function edpToCxc(
  edp: EstadoDePago,
  mandanteId: string,
): Record<string, unknown> {
  return {
    edpId: edp.id,
    proyectoId: edp.proyectoId,
    projectId: edp.proyectoId, // clave real leída por finanzas/cxc/page.tsx
    mandanteId,
    numeroEdp: edp.numeroEdp ?? null,
    nombreCorto: edp.nombreCorto ?? null,
    monto: edp.monto,
    montoNeto: edp.montoNeto ?? edp.monto,
    montoTotal: edp.montoTotal ?? edp.monto,
    fechaEmisionCxC: new Date().toISOString(),
    // Solo si el EDP los trae: documentos antiguos siguen igual y el flujo
    // de caja cobra entonces el total, sin inventar una retención.
    ...(typeof edp.montoRetencionGarantia === "number" ? { montoRetencionGarantia: edp.montoRetencionGarantia } : {}),
    ...(typeof edp.montoLiquidoAPagar === "number" && edp.montoLiquidoAPagar > 0
      ? { montoLiquidoAPagar: edp.montoLiquidoAPagar }
      : {}),
    estadoCobranza: "pendiente",
  };
}
