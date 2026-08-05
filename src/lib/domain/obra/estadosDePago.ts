/**
 * OBRAPRO CHILE — DOMINIO OBRA · Estados de Pago (Fase 3)
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TRIGGER DE RE-EVALUACIÓN (ADR-001):
 * Se reabre ADR-001 y se evalúa mover este módulo a Postgres si se cumple:
 *  1. Un reporte de beta exige juntar ≥3 colecciones con filtros cruzados.
 *  2. Los agregados desnormalizados requieren >2 Cloud Functions/escrituras espejo.
 *  3. Costo Firestore para 30 constructoras > costo de instancia Postgres gestionada.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * FASE 3: La implementación real de cálculo de estados de pago, retenciones
 * y deuda solidaria (Ley 20.123) se construye en Fase 3 con datos de beta.
 * Este módulo existe como contrato tipado para que los repositorios
 * sean type-safe desde el inicio.
 */

import type { EstadoDePagoObraFase3 } from "./tipos";
import { ObraError } from "./tipos";

/**
 * Calcula el monto IVA y total de un estado de pago DE SUBCONTRATISTA
 * (dominio Fase 3 — ver EstadoDePagoObraFase3, no el EDP financiero
 * canónico de @/types/finanzas).
 * (Fase 3 implementará el flujo completo con retenciones y deuda solidaria.)
 */
export function calcularMontosTotales(
  montoNeto: number,
  ivaPct: number = 19,
): Pick<EstadoDePagoObraFase3, "montoNeto" | "montoIVA" | "montoTotal"> {
  if (montoNeto < 0) {
    throw new ObraError(
      "DOTACION_INVALIDA",
      "montoNeto",
      "El monto neto no puede ser negativo.",
    );
  }
  const montoIVA = Math.round(montoNeto * (ivaPct / 100));
  return {
    montoNeto,
    montoIVA,
    montoTotal: montoNeto + montoIVA,
  };
}
