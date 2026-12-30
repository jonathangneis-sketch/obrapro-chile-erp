/**
 * Estimación rápida del estado de pago de un período, para la calculadora
 * pública de la portada. No es un EDP: no descuenta anticipo, multas ni
 * reajustes. Los montos salen de `calcularMontosEdp`, la misma fuente que usa
 * el EDP real, para que la portada y el sistema nunca den cifras distintas.
 */
import { calcularMontosEdp, type MontosEdp } from "./calcularMontosEdp";
import { parseNumeroChile } from "@/lib/utils/numeroChile";

/** Tope de retención aceptado por la calculadora (porcentaje). */
export const RETENCION_MAXIMA = 30;

export interface EntradaEstimacionEdp {
  /** Monto neto del contrato, en pesos. Acepta texto chileno ("120.000.000"). */
  montoContrato: unknown;
  /** Avance del período, en porcentaje del contrato (0 a 100). */
  avancePeriodo: unknown;
  /** Retención de garantía pactada, en porcentaje (0 a 30). */
  retencion: unknown;
}

export type CampoEstimacionEdp = "montoContrato" | "avancePeriodo" | "retencion";

export type ResultadoEstimacionEdp =
  | { ok: true; montos: MontosEdp }
  | { ok: false; campo: CampoEstimacionEdp; mensaje: string };

export function estimarEdp(entrada: EntradaEstimacionEdp): ResultadoEstimacionEdp {
  const contrato = parseNumeroChile(entrada.montoContrato);
  if (contrato === null || contrato <= 0) {
    return { ok: false, campo: "montoContrato", mensaje: "Escribe el monto neto del contrato, mayor que cero." };
  }
  const avance = parseNumeroChile(entrada.avancePeriodo);
  if (avance === null || avance <= 0 || avance > 100) {
    return { ok: false, campo: "avancePeriodo", mensaje: "El avance del período va entre 0 y 100 %." };
  }
  const retencion = parseNumeroChile(entrada.retencion);
  if (retencion === null || retencion < 0 || retencion > RETENCION_MAXIMA) {
    return {
      ok: false,
      campo: "retencion",
      mensaje: `La retención va entre 0 y ${RETENCION_MAXIMA} %.`,
    };
  }
  return { ok: true, montos: calcularMontosEdp((contrato * avance) / 100, retencion) };
}
