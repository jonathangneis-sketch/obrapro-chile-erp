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
  getTasaSIS,
  sisIncluidoEnReforma,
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
   * previsional (Ley 21.735) y qué tasa SIS aplican. Si no se informa se usa
   * el mes en curso (hora de Chile).
   */
  periodo?: string;
  /**
   * true si el trabajador tiene 11 años o más de relación laboral al período
   * (Ley 19.728 arts. 5 y 9; ver `evaluarCesantiaOnceAnios`): el empleador
   * cotiza solo el 0,8 % de cesantía. Solo cambia el contrato indefinido.
   */
  cumpleOnceAniosCesantia?: boolean;
}

export interface CostoEmpleadorLiquidacion {
  /** Lo que recibe el trabajador (imponible + no imponible), antes de sus propios descuentos. */
  sueldoBruto: number;
  /**
   * Seguro de Invalidez y Sobrevivencia (DL 3.500), 100% de cargo del
   * empleador. Es el MONTO del SIS del período. Desde las remuneraciones de
   * agosto de 2026 NO es un costo adicional: está dentro del seguro social de
   * `reformaPrevisional` (ver `sisIncluidoEnReforma`) y no entra en
   * `totalLeyesSocialesEmpleador`. Antes de agosto de 2026 sí se paga aparte.
   */
  sis: number;
  /**
   * true si `sis` ya está contenido en `reformaPrevisional.total` (períodos
   * desde 2026-08): se muestra como sub-línea y no se suma de nuevo. Las
   * liquidaciones guardadas antes de 2026-12-11 no traen esta marca: se
   * decide por el período (`sisPagadoAparte`).
   */
  sisIncluidoEnReforma?: boolean;
  /** Tasa SIS aplicada (decimal) — por período, ver `getTasaSIS`. */
  tasaSIS?: number;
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
  /**
   * Suma de todas las leyes sociales de cargo del empleador: Mutual + AFC
   * empleador + CCAF + reforma Ley 21.735, más el SIS SOLO cuando se paga
   * aparte (períodos anteriores a ago-2026; después ya está dentro de la
   * reforma).
   */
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
  const topes = resolverTopesPrevisionales(input, input.periodo);
  const baseTopeadaPrevisional =
    input.valorUF && input.valorUF > 0
      ? aplicarTopeImponible(totalImponible, topes.topeImponibleUF, input.valorUF)
      : totalImponible;
  const baseTopeadaAFC =
    input.valorUF && input.valorUF > 0
      ? aplicarTopeImponible(totalImponible, topes.topeCesantiaUF, input.valorUF)
      : totalImponible;

  const tasaMutualTotal = calcularTasaMutualTotal(input.tasaMutualAdicional ?? 0);
  const tasaSIS = getTasaSIS(input.periodo);
  const sis = Math.round(baseTopeadaPrevisional * tasaSIS);
  const sisEnReforma = sisIncluidoEnReforma(input.periodo);
  const mutual = Math.round(baseTopeadaPrevisional * tasaMutualTotal);
  const afcEmpleador = Math.round(
    baseTopeadaAFC *
      getTasaCesantiaEmpleador(input.tipoContrato, {
        cumpleOnceAnios: input.cumpleOnceAniosCesantia,
      }),
  );
  const ccaf = calcularCostoCCAF(
    baseTopeadaPrevisional,
    input.afiliadaCCAF ?? false,
    input.tasaCCAF,
  );
  const reformaPrevisional = calcularAporteReformaEmpleador(
    baseTopeadaPrevisional,
    input.periodo,
  );

  // El SIS solo suma si se paga aparte: desde ago-2026 está dentro del
  // seguro social de la reforma (contarlo otra vez sobrestimaba el costo en
  // ~1,79 puntos del imponible).
  const sisAparte = sisEnReforma ? 0 : sis;
  const totalLeyesSocialesEmpleador =
    sisAparte + mutual + afcEmpleador + ccaf + reformaPrevisional.total;

  return {
    sueldoBruto,
    sis,
    sisIncluidoEnReforma: sisEnReforma,
    tasaSIS,
    mutual,
    tasaMutualTotal,
    afcEmpleador,
    ccaf,
    reformaPrevisional,
    totalLeyesSocialesEmpleador,
    costoTotalEmpleador: sueldoBruto + totalLeyesSocialesEmpleador,
  };
}

/**
 * SIS que se paga APARTE de la reforma para una liquidación ya guardada. Se
 * decide por el PERÍODO y no por el snapshot: las liquidaciones de ago-dic
 * 2026 se guardaron con el SIS y el 3,5 % completos y sin la marca
 * `sisIncluidoEnReforma`, y sumar ambos las cuenta dos veces.
 */
export function sisPagadoAparte(
  periodo: string | undefined,
  sisSnapshot: number | undefined,
): number {
  if (!sisSnapshot) return 0;
  return sisIncluidoEnReforma(periodo ?? "") ? 0 : sisSnapshot;
}

/**
 * Monto de SIS contado DE MÁS en el total de una liquidación guardada. Las de
 * ago-dic 2026 se guardaron con el SIS aparte Y el 3,5 % completo de la
 * reforma (que ya lo contiene), sin la marca `sisIncluidoEnReforma`. Solo hay
 * doble conteo si el snapshot trae la reforma (> 0): una liquidación de
 * ago-sep 2026 guardada SIN reforma no cuenta el SIS dos veces (tiene otro
 * problema: le falta la reforma) y no se toca. Las emitidas con la corrección
 * traen `sisIncluidoEnReforma: true` y ya vienen netas.
 */
export function sisContadoDeMas(
  periodo: string | undefined,
  costo: Pick<CostoEmpleadorLiquidacion, "sis" | "sisIncluidoEnReforma" | "reformaPrevisional"> | undefined,
): number {
  if (!costo || !costo.sis) return 0;
  if (costo.sisIncluidoEnReforma === true) return 0;
  if (!sisIncluidoEnReforma(periodo ?? "")) return 0;
  if (!((costo.reformaPrevisional?.total ?? 0) > 0)) return 0;
  return costo.sis;
}

/** `totalLeyesSocialesEmpleador` sin el doble conteo del SIS (ver `sisContadoDeMas`). */
export function totalLeyesSocialesNormalizado(
  periodo: string | undefined,
  costo: CostoEmpleadorLiquidacion | undefined,
): number {
  if (!costo) return 0;
  return (costo.totalLeyesSocialesEmpleador || 0) - sisContadoDeMas(periodo, costo);
}

/** `costoTotalEmpleador` sin el doble conteo del SIS (ver `sisContadoDeMas`). */
export function costoTotalEmpleadorNormalizado(
  periodo: string | undefined,
  costo: CostoEmpleadorLiquidacion | undefined,
): number | undefined {
  if (!costo || costo.costoTotalEmpleador === undefined) return undefined;
  return costo.costoTotalEmpleador - sisContadoDeMas(periodo, costo);
}

/**
 * Lo que el empleador debe pagar a Previred por una liquidación: SIS, mutual,
 * seguro de cesantía del empleador, CCAF y la cotización de la reforma
 * previsional (Ley 21.735). Las liquidaciones anteriores a la reforma no
 * traen `reformaPrevisional`: ahí aporta 0.
 */
export function aporteEmpleadorPrevired(
  costo: CostoEmpleadorLiquidacion | undefined,
  periodo?: string,
): number {
  if (!costo) return 0;
  // Desde ago-2026 el SIS ya está dentro del 3,5 % de la reforma: no se cuenta
  // dos veces (aunque el snapshot guardado lo traiga por separado).
  return (
    sisPagadoAparte(periodo, costo.sis) +
    (costo.mutual || 0) +
    (costo.afcEmpleador || 0) +
    (costo.ccaf || 0) +
    (costo.reformaPrevisional?.total || 0)
  );
}
