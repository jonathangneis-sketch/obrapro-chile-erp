/**
 * OBRAPRO CHILE — Horas extraordinarias (Art. 30-32 Código del Trabajo)
 *
 * Antes de este módulo, `horasExtrasMonto` en una liquidación era un monto
 * tecleado a mano en `LiquidacionFormModal.tsx`: sin fórmula, sin tope, sin
 * relación con el sueldo base ni la jornada real del trabajador. Cualquier
 * cifra pasaba el "cálculo automático 2026" que decía el encabezado del
 * modal. Esta es la función pura que lo reemplaza: recibe HORAS trabajadas y
 * devuelve el MONTO legal a pagar.
 *
 * Fórmula (criterio estándar de la Dirección del Trabajo, ya usado y
 * correcto en `costoManoObra.ts` — se REUTILIZA su `valorHoraOrdinaria` en
 * vez de reimplementarla, que es justo el error que tenía
 * `src/lib/engines/RemuneracionesEngine.ts`, ver cabecera de ese archivo):
 *
 *   valor hora ordinaria = (sueldo base ÷ 30) × 28 ÷ jornada semanal
 *   valor hora extra      = valor hora ordinaria × 1,5   (Art. 32 CT, recargo 50%)
 *
 * Tope legal (Art. 31 CT): las horas extraordinarias no pueden exceder de
 * 2 horas diarias. Este módulo no rechaza ni recorta un monto que exceda el
 * tope —una liquidación real puede necesitar pagar horas ya trabajadas
 * aunque hayan excedido el límite, y no es este cálculo el que decide si eso
 * se corrige hacia adelante— pero SIEMPRE lo señala (`excedeTopeLegal`) para
 * que quien liquida vea la alerta, en vez de que el exceso pase en silencio
 * como ocurría con el campo libre anterior.
 *
 * Fuente: Código del Trabajo Arts. 30-32. Verificado 2026-08-21:
 * https://www.dt.gob.cl/portal/1628/w3-article-60769.html
 */
import {
  valorHoraOrdinaria,
  JORNADA_SEMANAL_HORAS,
  RECARGO_HORA_EXTRA,
} from "./costoManoObra";

/** Tope legal de horas extraordinarias por día (Art. 31 CT). */
export const TOPE_HORAS_EXTRA_DIARIO = 2;

export interface InputHorasExtra {
  /** Sueldo base mensual pactado del trabajador (no el prorrateado por días). */
  sueldoBase: number;
  /** Horas extraordinarias efectivamente trabajadas en el periodo. */
  horasExtras: number;
  /**
   * Jornada semanal ordinaria pactada. Por defecto la ordinaria vigente
   * histórica (`JORNADA_SEMANAL_HORAS`) — usa
   * `resolverJornadaSemanalMaxima(fecha)` de `previredIndicadores.ts` si el
   * cálculo debe resolverse por la fecha real del periodo liquidado.
   */
  jornadaSemanalHoras?: number;
  /**
   * Días trabajados en el periodo, para estimar el tope legal acumulado del
   * mes (tope diario × días trabajados). Por defecto 30 (mes completo).
   */
  diasTrabajados?: number;
}

export interface ResultadoHorasExtra {
  valorHoraOrdinaria: number;
  /** valorHoraOrdinaria × 1,5 (Art. 32 CT). */
  valorHoraExtra: number;
  /** Horas efectivamente pagadas en este cálculo (= horasExtras recibidas, sin recortar). */
  horasExtras: number;
  /** Tope legal acumulado del periodo (2h × días trabajados, Art. 31 CT). */
  topeHorasPeriodo: number;
  /** true si las horas ingresadas superan el tope legal estimado del periodo. */
  excedeTopeLegal: boolean;
  /** Monto a pagar: horasExtras × valorHoraExtra, redondeado al peso entero. */
  monto: number;
}

/** Horas extraordinarias sin trabajar / sin sueldo — resultado neutro reutilizable. */
function resultadoCero(valorHoraOrd: number, topeHorasPeriodo: number): ResultadoHorasExtra {
  return {
    valorHoraOrdinaria: valorHoraOrd,
    valorHoraExtra: valorHoraOrd * (1 + RECARGO_HORA_EXTRA),
    horasExtras: 0,
    topeHorasPeriodo,
    excedeTopeLegal: false,
    monto: 0,
  };
}

/**
 * Calcula el monto legal de horas extraordinarias a partir de las horas
 * efectivamente trabajadas — nunca a partir de un monto ingresado a mano.
 */
export function calcularHorasExtra(input: InputHorasExtra): ResultadoHorasExtra {
  const sueldoBase = Math.max(0, input.sueldoBase || 0);
  const diasTrabajados =
    input.diasTrabajados && input.diasTrabajados > 0 ? input.diasTrabajados : 30;
  const jornada =
    input.jornadaSemanalHoras && input.jornadaSemanalHoras > 0
      ? input.jornadaSemanalHoras
      : JORNADA_SEMANAL_HORAS;

  const horaOrdinaria = valorHoraOrdinaria(sueldoBase, jornada);
  const topeHorasPeriodo = TOPE_HORAS_EXTRA_DIARIO * diasTrabajados;

  const horasExtras = Math.max(0, input.horasExtras || 0);
  if (horasExtras === 0 || sueldoBase === 0) {
    return resultadoCero(horaOrdinaria, topeHorasPeriodo);
  }

  const horaExtra = horaOrdinaria * (1 + RECARGO_HORA_EXTRA);

  return {
    valorHoraOrdinaria: horaOrdinaria,
    valorHoraExtra: horaExtra,
    horasExtras,
    topeHorasPeriodo,
    excedeTopeLegal: horasExtras > topeHorasPeriodo,
    monto: Math.round(horasExtras * horaExtra),
  };
}
