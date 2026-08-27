/**
 * OBRAPRO CHILE — Costo total empleador de una liquidación
 *
 * `costoManoObra.ts` ya resuelve correctamente cuánto cuesta un DÍA de un
 * trabajador para imputarlo a una partida de obra (SIS + Mutual + AFC
 * empleador sobre el imponible del día). Este módulo aplica la misma lógica
 * de leyes sociales al MES completo de una liquidación, sumando Caja de
 * Compensación cuando corresponde — para poder mostrar "cuánto le cuesta
 * realmente este trabajador a la empresa" en la propia pantalla de
 * liquidación. Antes de este módulo eso solo existía para costear un
 * presupuesto de obra, nunca para una liquidación real ya emitida.
 *
 * Reutiliza las tasas de `previredIndicadores.ts` — no reimplementa
 * ninguna tasa ni tope.
 */
import {
  TASA_SIS_EMPLEADOR,
  calcularTasaMutualTotal,
  calcularCostoCCAF,
  getTasaCesantiaEmpleador,
  type TipoContratoCesantia,
} from "./previredIndicadores";

export interface InputCostoEmpleador {
  /** Base imponible del trabajador en el periodo (sueldo + horas extra + gratificación + haberes imponibles). */
  totalImponible: number;
  /** Haberes NO imponibles del periodo (movilización, colación, viáticos, bonos no imponibles). No genera leyes sociales. */
  totalNoImponible: number;
  tipoContrato: TipoContratoCesantia;
  /** Tasa adicional diferenciada de mutualidad (DS 67) de la empresa. 0 (o ausente) si no se conoce. */
  tasaMutualAdicional?: number;
  /** Si la empresa está afiliada a una Caja de Compensación (Ley 18.833). */
  afiliadaCCAF?: boolean;
  /** Tasa de administración CCAF pactada, si difiere de la referencial. */
  tasaCCAF?: number;
}

export interface CostoEmpleadorLiquidacion {
  /** Lo que recibe el trabajador (imponible + no imponible), antes de sus propios descuentos. */
  sueldoBruto: number;
  /** Seguro de Invalidez y Sobrevivencia (DL 3.500), 100% de cargo del empleador. */
  sis: number;
  /** Mutualidad Ley 16.744 (básica + adicional diferenciada), 100% de cargo del empleador. */
  mutual: number;
  /** Tasa total de mutual efectivamente aplicada (básica + adicional), informativa. */
  tasaMutualTotal: number;
  /** Seguro de Cesantía, aporte de cargo del empleador (2,4% indefinido / 3% plazo fijo/faena). */
  afcEmpleador: number;
  /** Caja de Compensación, si aplica. 0 si la empresa no está afiliada. */
  ccaf: number;
  /** Suma de todas las leyes sociales de cargo del empleador (SIS + Mutual + AFC empleador + CCAF). */
  totalLeyesSocialesEmpleador: number;
  /** sueldoBruto + totalLeyesSocialesEmpleador — el costo real para la empresa. */
  costoTotalEmpleador: number;
}

/**
 * Costo total empleador de UNA liquidación (equivalente mensual de
 * `calcularCostoDia`, ver `costoManoObra.ts`, pero sobre haberes ya
 * consolidados del periodo en vez de un día suelto).
 */
export function calcularCostoEmpleador(input: InputCostoEmpleador): CostoEmpleadorLiquidacion {
  const totalImponible = Math.max(0, input.totalImponible || 0);
  const totalNoImponible = Math.max(0, input.totalNoImponible || 0);
  const sueldoBruto = totalImponible + totalNoImponible;

  const tasaMutualTotal = calcularTasaMutualTotal(input.tasaMutualAdicional ?? 0);
  const sis = Math.round(totalImponible * TASA_SIS_EMPLEADOR);
  const mutual = Math.round(totalImponible * tasaMutualTotal);
  const afcEmpleador = Math.round(totalImponible * getTasaCesantiaEmpleador(input.tipoContrato));
  const ccaf = calcularCostoCCAF(totalImponible, input.afiliadaCCAF ?? false, input.tasaCCAF);

  const totalLeyesSocialesEmpleador = sis + mutual + afcEmpleador + ccaf;

  return {
    sueldoBruto,
    sis,
    mutual,
    tasaMutualTotal,
    afcEmpleador,
    ccaf,
    totalLeyesSocialesEmpleador,
    costoTotalEmpleador: sueldoBruto + totalLeyesSocialesEmpleador,
  };
}
