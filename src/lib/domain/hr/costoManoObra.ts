import {
  TASA_MUTUAL_BASICA,
  getTasaCesantiaEmpleador,
  getTasaSIS,
  getTramoReformaPrevisional,
  periodoActualYYYYMM,
  resolverJornadaSemanalMaxima,
  type TipoContratoCesantia,
} from "@/lib/domain/hr/previredIndicadores";
import { evaluarCesantiaOnceAnios } from "@/lib/domain/hr/antiguedadServicio";

/**
 * Costo de mano de obra imputable a una partida de obra.
 *
 * ── Por qué existe (2026-08-13) ─────────────────────────────────────────────
 * Hasta ahora la mano de obra NO llegaba nunca al costo de la partida. El
 * repositorio de asistencia calculaba un costo aproximado (`sueldoBase / 30`)
 * y lo descartaba sin usarlo, y el evento de liquidación que debía imputarlo
 * lo emitía una función sin consumidores. Resultado: en una obra, el costo real
 * de la mano de obra era $0.
 *
 * Esta es la pieza que faltaba: una función PURA que responde "cuánto le cuesta
 * a la empresa este día de este trabajador". Sin I/O, testeable, y con las
 * fuentes normativas citadas.
 *
 * ── Por qué NO es `sueldoBase / 30` ─────────────────────────────────────────
 * Esa cifra es lo que recibe el trabajador, no lo que gasta la empresa. El
 * costo empleador incluye las cotizaciones que paga la empresa POR SOBRE el
 * sueldo (SIS, mutualidad, AFC empleador y, desde agosto de 2026, la cotización
 * de la reforma previsional que ya incluye el SIS), que en Chile suman del orden
 * de un 8% adicional. Imputar solo el sueldo base subvalora sistemáticamente el costo
 * de obra — que es justamente el error que este módulo viene a corregir.
 *
 * NOTA: las cotizaciones de cargo del TRABAJADOR (AFP, salud, AFC trabajador)
 * NO se suman: salen del mismo sueldo bruto, ya contabilizado. Sumarlas sería
 * doble conteo.
 */

/** Días de un mes para efectos remuneracionales (convención chilena). */
export const DIAS_MES_REMUNERACIONAL = 30;

/** Recargo mínimo legal de la hora extraordinaria (Art. 32 CT). */
export const RECARGO_HORA_EXTRA = 0.5;

export interface InputCostoDia {
  /** Sueldo base mensual del trabajador, en pesos. */
  sueldoBase: number;
  /** Estado del día. Solo "presente" genera costo de jornada. */
  estado: "presente" | "ausente" | "licencia" | "vacaciones";
  /** Horas extraordinarias del día (Art. 32 CT). */
  horasExtras?: number;
  /** Fecha de la asistencia, usada para resolver la jornada máxima legal. */
  fecha?: Date | string;
  /** Determina la tasa de AFC de cargo del empleador. */
  tipoContrato?: TipoContratoCesantia;
  /**
   * Jornada semanal pactada, si difiere de la ordinaria (jornada parcial,
   * Art. 40 bis). Por defecto, la ordinaria vigente.
   */
  jornadaSemanalHoras?: number;
  /**
   * Fecha de ingreso "YYYY-MM-DD" (hora de Chile, ver `fechaIngresoISODeTimestamp`).
   * Con ella se aplica la regla de cesantía de los 11 años (empleador 0,8 %) a
   * los indefinidos. Sin ella la estimación usa 2,4 % (puede sobrestimar 1,6
   * puntos del imponible en trabajadores con 11 o más años).
   */
  fechaIngresoISO?: string;
}

export interface CostoDia {
  /** Sueldo base proporcional al día. */
  sueldoDia: number;
  /** Sobresueldo por horas extraordinarias. */
  sobresueldo: number;
  /** Cotizaciones de cargo del EMPLEADOR sobre el imponible del día. */
  leyesSociales: number;
  /** Costo total para la empresa. Es lo que se imputa a la partida. */
  total: number;
}

/**
 * Período de remuneración "YYYY-MM" de una fecha de asistencia. Una cadena
 * "YYYY-MM-DD" se lee tal cual (sin pasar por zonas horarias); un `Date` se
 * interpreta en hora de Chile. Sin fecha (o inválida): el mes en curso.
 */
function periodoDeFecha(fecha?: Date | string): string {
  if (typeof fecha === "string") {
    const m = /^(\d{4})-(\d{2})/.exec(fecha);
    if (m) return `${m[1]}-${m[2]}`;
  } else if (fecha instanceof Date && !Number.isNaN(fecha.getTime())) {
    return periodoActualYYYYMM(fecha);
  }
  return periodoActualYYYYMM();
}

/**
 * Tasa de leyes sociales del EMPLEADOR (sin AFC) que rige un período:
 * mutual básica + cotización de la reforma previsional (Ley 21.735), más el
 * SIS SOLO si se paga aparte. Desde las remuneraciones de agosto de 2026 el
 * 3,5 % de la reforma ya incluye el SIS (2,5 % de seguro social), así que el
 * efecto neto respecto del modelo anterior (SIS + mutual + AFC) es
 * +3,5 % − SIS ≈ +1,71 puntos del imponible; antes de agosto de 2026 el SIS
 * va aparte y entre ago-2025 y jul-2026 se suma además el 1 % de la reforma.
 * Fuentes: ver `previredIndicadores.ts` (REFORMA_TASAS_POR_PERIODO, getTasaSIS).
 */
export function tasaLeyesSocialesEmpleadorSinAFC(periodo: string): number {
  const tramo = getTramoReformaPrevisional(periodo);
  const reforma = tramo
    ? tramo.capitalizacionIndividual + tramo.rentabilidadProtegida + tramo.seguroSocial
    : 0;
  const sisAparte = tramo && tramo.seguroSocial > 0 ? 0 : getTasaSIS(periodo);
  return sisAparte + TASA_MUTUAL_BASICA + reforma;
}

/** Semanas del ciclo de 28 días con que la DT deriva el valor hora. */
export const SEMANAS_CICLO_DT = 4;

/**
 * Valor de la hora ordinaria.
 *
 * Fórmula de la Dirección del Trabajo: (sueldo mensual ÷ 30) × 28 ÷ (jornada
 * semanal × 4). Los 28 días son un ciclo de 4 semanas, así que se dividen por
 * las horas de esas 4 semanas: con 42 h el divisor es 168 y la hora extra
 * (× 1,5) equivale al factor 0,0083333 que publica la DT.
 *
 * Hasta 2026-11-12 el código dividía solo por la jornada semanal, lo que
 * cuadruplicaba el valor hora y, con él, el pago de horas extraordinarias y
 * el sobresueldo imputado a obra.
 *
 * Fuente: DT, "¿Cómo se calcula el valor de la hora extraordinaria…?",
 * https://dt.gob.cl/portal/1628/w3-article-95182.html (consultado 2026-11-12).
 */
export function valorHoraOrdinaria(
  sueldoBase: number,
  jornadaSemanalHoras: number,
): number {
  if (sueldoBase <= 0 || jornadaSemanalHoras <= 0) return 0;
  return ((sueldoBase / DIAS_MES_REMUNERACIONAL) * 28) / (jornadaSemanalHoras * SEMANAS_CICLO_DT);
}

/**
 * Costo empleador de un día de trabajo, imputable a la partida.
 *
 * Los días no trabajados (`ausente`) no generan costo. `licencia` y
 * `vacaciones` tampoco se imputan a la OBRA: la licencia la paga la entidad
 * previsional y el feriado es un costo de la empresa, no de la partida que se
 * está ejecutando ese día. Imputarlos distorsionaría el costo unitario real de
 * la partida, que es para lo que sirve este número.
 */
export function calcularCostoDia(input: InputCostoDia): CostoDia {
  const CERO: CostoDia = {
    sueldoDia: 0,
    sobresueldo: 0,
    leyesSociales: 0,
    total: 0,
  };

  if (input.estado !== "presente") return CERO;
  if (!input.sueldoBase || input.sueldoBase <= 0) return CERO;

  const sueldoDia = input.sueldoBase / DIAS_MES_REMUNERACIONAL;

  const horasExtras = Math.max(0, input.horasExtras ?? 0);
  const jornadaSemanalHoras =
    input.jornadaSemanalHoras ??
    (input.fecha ? resolverJornadaSemanalMaxima(input.fecha) : undefined);
  if (horasExtras > 0 && (!jornadaSemanalHoras || jornadaSemanalHoras <= 0)) {
    throw new TypeError(
      "Para valorizar horas extra informa la jornada semanal pactada o una fecha de asistencia.",
    );
  }
  const sobresueldo =
    horasExtras > 0
      ? horasExtras *
        valorHoraOrdinaria(input.sueldoBase, jornadaSemanalHoras!) *
        (1 + RECARGO_HORA_EXTRA)
      : 0;

  // Base imponible del día: sueldo + sobresueldo (ambos son imponibles).
  const imponibleDia = sueldoDia + sobresueldo;

  // Cotizaciones de cargo del EMPLEADOR.
  const tipoContrato = input.tipoContrato ?? "indefinido";
  const periodo = periodoDeFecha(input.fecha);
  const cumpleOnceAnios =
    tipoContrato === "indefinido" &&
    evaluarCesantiaOnceAnios(input.fechaIngresoISO, periodo).estado === "aplica";
  const tasaAfcEmpleador = getTasaCesantiaEmpleador(tipoContrato, { cumpleOnceAnios });
  const leyesSociales =
    imponibleDia * (tasaLeyesSocialesEmpleadorSinAFC(periodo) + tasaAfcEmpleador);

  const total = imponibleDia + leyesSociales;

  // Se redondea solo el total: redondear cada componente acumularía error al
  // sumar muchos días de muchos trabajadores en una partida.
  return {
    sueldoDia,
    sobresueldo,
    leyesSociales,
    total: Math.round(total),
  };
}

/**
 * Delta a aplicar sobre el costo acumulado de una partida cuando un registro de
 * asistencia se CORRIGE.
 *
 * La asistencia se edita: alguien marca "presente" y después corrige a
 * "ausente", o cambia la partida a la que se imputó el día. Sin delta, cada
 * corrección sumaría un costo nuevo encima del anterior y la partida quedaría
 * inflada para siempre.
 *
 * Devuelve los movimientos a aplicar. Cuando cambia la partida, son DOS: restar
 * en la anterior y sumar en la nueva.
 */
export function calcularDeltaImputacion(params: {
  costoAnterior: number;
  partidaAnterior?: string;
  costoNuevo: number;
  partidaNueva?: string;
}): { partidaId: string; delta: number }[] {
  const { costoAnterior, partidaAnterior, costoNuevo, partidaNueva } = params;

  // Misma partida (o ambas sin partida): un solo movimiento por la diferencia.
  if (partidaAnterior === partidaNueva) {
    if (!partidaNueva) return [];
    const delta = costoNuevo - costoAnterior;
    return delta === 0 ? [] : [{ partidaId: partidaNueva, delta }];
  }

  // Cambió la imputación: se revierte en la vieja y se aplica en la nueva.
  const movimientos: { partidaId: string; delta: number }[] = [];
  if (partidaAnterior && costoAnterior !== 0) {
    movimientos.push({ partidaId: partidaAnterior, delta: -costoAnterior });
  }
  if (partidaNueva && costoNuevo !== 0) {
    movimientos.push({ partidaId: partidaNueva, delta: costoNuevo });
  }
  return movimientos;
}
