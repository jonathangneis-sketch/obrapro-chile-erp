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
  resolverTopesPrevisionales,
  aplicarTopeImponible,
  calcularAporteReformaEmpleador,
  calcularTasaMutualTotal,
  calcularCostoCCAF,
  getTasaCesantiaEmpleador,
  type AporteReformaPrevisional,
  type TipoContratoCesantia,
} from "./previredIndicadores";

export interface InputCostoEmpleador {
  /** Topes vivos del período (si faltan, constantes del código). */
  topeImponibleUF?: number;
  topeCesantiaUF?: number;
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
  /**
   * Valor UF del periodo. Con él se aplican los topes imponibles legales (90
   * UF para SIS/mutual/reforma, 135,2 UF para AFC). Sin él NO se topa nada y
   * el costo queda sobrestimado para sueldos altos — ver nota de
   * `calcularCostoEmpleador`.
   */
  valorUF?: number;
  /**
   * Periodo de la remuneración, "YYYY-MM". Determina qué tramo de la reforma
   * previsional (Ley 21.735) aplica. Si no se informa se usa el mes en curso.
   */
  periodo?: string;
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
  /**
   * Cotización de la reforma previsional (Ley 21.735), 100% cargo del
   * empleador, obligatoria desde las remuneraciones de agosto de 2026.
   * Trae el desglose porque sus tres componentes se declaran por separado.
   */
  reformaPrevisional: AporteReformaPrevisional;
  /** Suma de todas las leyes sociales de cargo del empleador (SIS + Mutual + AFC empleador + CCAF + reforma Ley 21.735). */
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

  // Las cotizaciones del empleador se calculan sobre la renta TOPADA, igual
  // que las del trabajador (DL 3.500 Art. 16 / Ley 16.744 / Ley 19.728).
  // Antes se usaba el imponible completo, lo que sobrestimaba el costo de
  // todo sueldo sobre el tope (~90 UF). Si el llamador no pasa `valorUF` no
  // hay con qué convertir el tope a pesos y se mantiene el comportamiento
  // anterior, sin topar.
  const topes = resolverTopesPrevisionales(input);
  const baseTopeadaPrevisional =
    input.valorUF && input.valorUF > 0
      ? aplicarTopeImponible(totalImponible, topes.topeImponibleUF, input.valorUF)
      : totalImponible;
  const baseTopeadaAFC =
    input.valorUF && input.valorUF > 0
      ? aplicarTopeImponible(totalImponible, topes.topeCesantiaUF, input.valorUF)
      : totalImponible;

  const tasaMutualTotal = calcularTasaMutualTotal(input.tasaMutualAdicional ?? 0);
  const sis = Math.round(baseTopeadaPrevisional * TASA_SIS_EMPLEADOR);
  const mutual = Math.round(baseTopeadaPrevisional * tasaMutualTotal);
  const afcEmpleador = Math.round(baseTopeadaAFC * getTasaCesantiaEmpleador(input.tipoContrato));
  const ccaf = calcularCostoCCAF(
    baseTopeadaPrevisional,
    input.afiliadaCCAF ?? false,
    input.tasaCCAF,
  );
  const reformaPrevisional = calcularAporteReformaEmpleador(
    baseTopeadaPrevisional,
    input.periodo,
  );

  const totalLeyesSocialesEmpleador =
    sis + mutual + afcEmpleador + ccaf + reformaPrevisional.total;

  return {
    sueldoBruto,
    sis,
    mutual,
    tasaMutualTotal,
    afcEmpleador,
    ccaf,
    reformaPrevisional,
    totalLeyesSocialesEmpleador,
    costoTotalEmpleador: sueldoBruto + totalLeyesSocialesEmpleador,
  };
}
