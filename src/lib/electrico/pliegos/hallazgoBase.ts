/**
 * Utilidades comunes de los verificadores por pliego (RIC N°08, 09, 11, 12,
 * 13, 15, 16, 17 y 19).
 *
 * Regla de honestidad del módulo: un dato que el proyectista NO declaró jamás
 * se convierte en «cumple». `ok === undefined` produce estado «verificar»;
 * `ok === null` produce «no_aplica» (la exigencia no corresponde al caso).
 */

import type { HallazgoRIC, Severidad } from "./verificador";

export function crearHallazgo(
  id: string,
  pliego: string,
  numeral: string,
  severidad: Severidad,
  exigencia: string,
  ok: boolean | null | undefined,
  detalle: string,
): HallazgoRIC {
  return {
    id,
    pliego,
    numeral,
    severidad,
    exigencia,
    estado:
      ok === undefined
        ? "verificar"
        : ok === null
          ? "no_aplica"
          : ok
            ? "cumple"
            : "incumple",
    detalle,
  };
}

/** `valor <= limite`, o `undefined` si el dato no fue declarado. */
export function menorOIgual(valor: number | undefined, limite: number): boolean | undefined {
  return valor === undefined ? undefined : valor <= limite;
}

/** `valor >= limite`, o `undefined` si el dato no fue declarado. */
export function mayorOIgual(valor: number | undefined, limite: number): boolean | undefined {
  return valor === undefined ? undefined : valor >= limite;
}

/** Texto «—» cuando el dato no fue declarado. */
export function mostrar(valor: number | string | undefined, unidad = ""): string {
  return valor === undefined ? "—" : `${valor}${unidad ? ` ${unidad}` : ""}`;
}
