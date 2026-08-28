/**
 * OBRAPRO CHILE — ¿Esta liquidación ya está cerrada?
 *
 * Una liquidación de sueldo deja de ser un borrador editable en cuanto se
 * emite o el trabajador la firma. Desde ese momento es un documento laboral
 * con valor probatorio: la firma electrónica y el hash del contenido son lo
 * que permite acreditar ante la DT que lo que el trabajador firmó es lo que
 * el sistema guardó. Reescribir el documento encima destruye esa cadena sin
 * dejar rastro.
 *
 * Se guarda como función pura y testeada, y no como un `if` dentro del
 * repositorio, porque la misma pregunta la necesitan el guardado desde el
 * panel, la emisión y cualquier corrección futura: si cada uno la responde
 * por su cuenta, tarde o temprano uno se olvida de mirar la firma.
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";

/** Campos que, si están presentes, indican que la liquidación ya se cerró. */
export type LiquidacionCerrablePick = Pick<
  LiquidacionSueldo,
  "estado" | "firmadaEn" | "emitidaEn" | "contenidoHash"
>;

/**
 * Devuelve el motivo por el que la liquidación NO puede sobrescribirse, o
 * `null` si todavía es un borrador libre.
 *
 * El mensaje va dirigido a quien está cerrando la nómina, no al
 * desarrollador: dice qué pasó con el documento, no qué campo se comprobó.
 *
 * El orden importa: la firma del trabajador es el hecho más fuerte y el que
 * hay que nombrar primero, aunque además esté emitida.
 */
export function motivoLiquidacionCerrada(
  liq: Partial<LiquidacionCerrablePick> | null | undefined,
): string | null {
  if (!liq) return null;

  if (liq.firmadaEn) {
    return "el trabajador ya la firmó electrónicamente";
  }
  if (liq.estado === "pagada") {
    return "ya está marcada como pagada";
  }
  if (liq.estado === "emitida" || liq.emitidaEn) {
    return "ya fue emitida";
  }
  if (liq.contenidoHash) {
    // Puede existir sin `emitidaEn` en liquidaciones emitidas antes de que
    // ese campo se persistiera. El hash es la prueba de que se generó el
    // documento verificable, así que basta para bloquear.
    return "ya tiene un documento verificable generado";
  }
  return null;
}

/** Azúcar para leer la condición en positivo donde eso se lee mejor. */
export function puedeSobrescribirLiquidacion(
  liq: Partial<LiquidacionCerrablePick> | null | undefined,
): boolean {
  return motivoLiquidacionCerrada(liq) === null;
}
