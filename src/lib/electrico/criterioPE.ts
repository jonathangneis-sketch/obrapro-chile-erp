/**
 * Criterio explícito del conductor de protección (PE) por circuito.
 *
 * La regla vive en `seccionPEProteccion` (RIC N°06, Anexo 6.7, cobre):
 *   S ≤ 25 mm² → PE = S · 25 < S ≤ 50 → 25 mm² · S > 50 → S/2.
 * Aquí solo se hace visible: la sección propuesta y la regla aplicada, rotulada
 * «verificar» porque el resultado es una propuesta de diseño que el proyectista
 * contrasta con RIC N°06 (no se afirma cumplimiento). Módulo puro.
 */

import { seccionPEProteccion } from "@/lib/electrico/pliegos/conductores";

export const FUENTE_PE = "RIC N°06 Anexo 6.7";

export const NOTA_CRITERIO_PE =
  "PE propuesto con el criterio de RIC N°06 Anexo 6.7 para conductores de cobre (S ≤ 25: igual a la fase; 25 < S ≤ 50: 25 mm²; S > 50: S/2). Propuesta de diseño: verificar contra RIC N°06 antes de presentar.";

export interface CriterioPE {
  faseMm2: number;
  peMm2: number;
  /** Regla aplicada, en palabras. */
  regla: string;
  /** Siempre «verificar»: es una propuesta, no una declaración de cumplimiento. */
  estado: "verificar";
}

export function criterioPE(seccionFaseMm2: number): CriterioPE {
  const peMm2 = seccionPEProteccion(seccionFaseMm2);
  const regla =
    seccionFaseMm2 <= 25
      ? "S ≤ 25 mm²: PE = fase"
      : seccionFaseMm2 <= 50
        ? "25 < S ≤ 50 mm²: PE = 25 mm²"
        : "S > 50 mm²: PE = S/2";
  return { faseMm2: seccionFaseMm2, peMm2, regla, estado: "verificar" };
}
