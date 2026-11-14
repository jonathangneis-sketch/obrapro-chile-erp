/**
 * OBRAPRO CHILE — Auditoría de horas extraordinarias ya liquidadas.
 *
 * Hasta el 2026-11-12 el valor de la hora ordinaria se calculaba dividiendo el
 * sueldo solo por la jornada semanal, sin el ×4 de las semanas del ciclo (ver
 * `valorHoraOrdinaria` en `costoManoObra.ts`). Toda liquidación con horas extra
 * emitida antes de esa corrección quedó con el monto cercano a 4 veces el legal.
 *
 * Este módulo NO corrige nada: señala cuáles liquidaciones tienen un monto de
 * horas extra que ningún valor legal posible explica, para que una persona
 * decida cómo regularizarlas. Es una función pura, sin I/O.
 *
 * ── Qué se compara ──────────────────────────────────────────────────────────
 * Monto pagado (`horasExtrasMonto`) contra las horas trabajadas
 * (`horasExtrasHoras`) valorizadas con la fórmula vigente de la DT:
 *   hora ordinaria = sueldo ÷ 30 × 28 ÷ (jornada semanal × 4)
 *   hora extra     = hora ordinaria × 1,5
 * La liquidación no guarda la jornada pactada, así que se calcula un RANGO: el
 * valor mínimo (con el tope legal de jornada del período) y el máximo (con 40 h,
 * la jornada legal más baja). Solo se marca «sobrepagada» si el monto pagado
 * supera incluso el máximo; entre ambos queda «revisar jornada». Esto evita
 * falsos positivos con jornadas parciales y nunca inventa una jornada.
 *
 * Una liquidación con horas extra pero SIN las horas registradas
 * (`horasExtrasHoras` ausente: monto tecleado a mano, anterior a 08-2026) no se
 * puede verificar: se informa como «no verificable», no como correcta.
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";
import { valorHoraOrdinaria, RECARGO_HORA_EXTRA } from "./costoManoObra";
import { resolverJornadaSemanalMaxima } from "./previredIndicadores";

/** Jornada semanal legal más baja prevista por la Ley 21.561 (desde abril de 2028). */
export const JORNADA_LEGAL_MINIMA = 40;

/** Margen para absorber redondeos al peso entero. */
const TOLERANCIA_PESOS = 1;

export type EstadoAuditoriaHorasExtra =
  | "sin_horas_extra"
  | "correcta"
  | "revisar_jornada"
  | "sobrepagada"
  | "no_verificable";

export interface ResultadoAuditoriaHorasExtra {
  estado: EstadoAuditoriaHorasExtra;
  /** Lo pagado según la liquidación. */
  montoPagado: number;
  /** Monto legal con la jornada más alta posible del período (el más bajo). */
  montoLegalMinimo: number;
  /** Monto legal con 40 h semanales (el más alto posible). */
  montoLegalMaximo: number;
  /** Lo pagado de más respecto del máximo legal posible; 0 si no hay exceso demostrable. */
  excedenteMinimo: number;
  /** Lo pagado de más respecto del monto legal más bajo (aproximación si la jornada fue la legal). */
  excedenteProbable: number;
  /** Monto pagado ÷ monto legal mínimo (≈ 4 en el error conocido). null si no aplica. */
  razon: number | null;
}

function ultimoDiaDelPeriodo(periodo: string): Date {
  const [anio, mes] = periodo.split("-").map(Number);
  return new Date(Date.UTC(anio, mes, 0));
}

const CERO = (montoPagado: number, estado: EstadoAuditoriaHorasExtra): ResultadoAuditoriaHorasExtra => ({
  estado,
  montoPagado,
  montoLegalMinimo: 0,
  montoLegalMaximo: 0,
  excedenteMinimo: 0,
  excedenteProbable: 0,
  razon: null,
});

export function auditarHorasExtraLiquidacion(
  liq: Pick<LiquidacionSueldo, "periodo" | "sueldoBase" | "horasExtrasMonto" | "horasExtrasHoras">,
): ResultadoAuditoriaHorasExtra {
  const pagado = Math.round(liq.horasExtrasMonto || 0);
  if (pagado <= 0) return CERO(0, "sin_horas_extra");

  const horas = liq.horasExtrasHoras ?? 0;
  if (!(horas > 0) || !(liq.sueldoBase > 0)) return CERO(pagado, "no_verificable");

  const jornadaTope = resolverJornadaSemanalMaxima(ultimoDiaDelPeriodo(liq.periodo));
  const porHora = (jornada: number) =>
    Math.round(horas * valorHoraOrdinaria(liq.sueldoBase, jornada) * (1 + RECARGO_HORA_EXTRA));

  const minimo = porHora(jornadaTope);
  const maximo = porHora(JORNADA_LEGAL_MINIMA);
  const excedenteMinimo = Math.max(0, pagado - maximo);

  let estado: EstadoAuditoriaHorasExtra;
  if (pagado > maximo + TOLERANCIA_PESOS) estado = "sobrepagada";
  else if (pagado > minimo + TOLERANCIA_PESOS) estado = "revisar_jornada";
  else estado = "correcta";

  return {
    estado,
    montoPagado: pagado,
    montoLegalMinimo: minimo,
    montoLegalMaximo: maximo,
    excedenteMinimo,
    excedenteProbable: Math.max(0, pagado - minimo),
    razon: minimo > 0 ? Math.round((pagado / minimo) * 100) / 100 : null,
  };
}

export interface HallazgoHorasExtra extends ResultadoAuditoriaHorasExtra {
  liquidacionId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  periodo: string;
  estadoLiquidacion: LiquidacionSueldo["estado"];
}

export interface ResumenAuditoriaHorasExtra {
  /** Liquidaciones con monto demostrablemente superior al legal. */
  sobrepagadas: HallazgoHorasExtra[];
  /** Entre el mínimo y el máximo legal: depende de la jornada pactada. */
  revisarJornada: HallazgoHorasExtra[];
  /** Con horas extra pero sin horas registradas. */
  noVerificables: HallazgoHorasExtra[];
  /** Suma de `excedenteMinimo` de las sobrepagadas (lo demostrable). */
  totalExcedenteMinimo: number;
  /** Suma de `excedenteProbable` de las sobrepagadas (si la jornada fue la legal). */
  totalExcedenteProbable: number;
}

/** Audita un conjunto de liquidaciones. Los borradores se omiten: aún se pueden recalcular. */
export function auditarHorasExtraPeriodo(
  liquidaciones: Pick<
    LiquidacionSueldo,
    | "id"
    | "periodo"
    | "estado"
    | "trabajadorNombre"
    | "trabajadorRut"
    | "sueldoBase"
    | "horasExtrasMonto"
    | "horasExtrasHoras"
  >[],
): ResumenAuditoriaHorasExtra {
  const resumen: ResumenAuditoriaHorasExtra = {
    sobrepagadas: [],
    revisarJornada: [],
    noVerificables: [],
    totalExcedenteMinimo: 0,
    totalExcedenteProbable: 0,
  };

  for (const liq of liquidaciones) {
    if (liq.estado === "borrador") continue;
    const r = auditarHorasExtraLiquidacion(liq);
    const hallazgo: HallazgoHorasExtra = {
      ...r,
      liquidacionId: liq.id,
      trabajadorNombre: liq.trabajadorNombre,
      trabajadorRut: liq.trabajadorRut,
      periodo: liq.periodo,
      estadoLiquidacion: liq.estado,
    };
    if (r.estado === "sobrepagada") {
      resumen.sobrepagadas.push(hallazgo);
      resumen.totalExcedenteMinimo += r.excedenteMinimo;
      resumen.totalExcedenteProbable += r.excedenteProbable;
    } else if (r.estado === "revisar_jornada") resumen.revisarJornada.push(hallazgo);
    else if (r.estado === "no_verificable") resumen.noVerificables.push(hallazgo);
  }

  resumen.sobrepagadas.sort((a, b) => b.excedenteMinimo - a.excedenteMinimo);
  return resumen;
}
