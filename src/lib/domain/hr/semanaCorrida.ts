/**
 * Semana corrida — remuneración de domingos y festivos (Art. 45 CT).
 *
 * ── Qué dice la norma (fuente oficial a la vista, oct-2026) ─────────────────
 * Art. 45 del Código del Trabajo, modificado por la Ley 20.281 (21-07-2008):
 *  - El trabajador remunerado EXCLUSIVAMENTE POR DÍA tiene derecho a la
 *    remuneración de domingos y festivos, equivalente al promedio de lo
 *    devengado en el período de pago: suma de las remuneraciones diarias
 *    devengadas ÷ número de días en que legalmente debió laborar.
 *  - Igual derecho tiene el trabajador con SUELDO MENSUAL Y REMUNERACIONES
 *    VARIABLES (comisiones, tratos, etc.); en ese caso «el promedio se
 *    calculará sólo en relación a la parte variable».
 *  - No se consideran las remuneraciones de carácter accesorio o
 *    extraordinario (gratificaciones, aguinaldos, bonificaciones).
 *  - Dirección del Trabajo, Ord. N° 6555 (14-12-2015), que invoca el dictamen
 *    N° 0110/001 (08-01-2009): cuando el cálculo es mensual, el divisor son los
 *    días laborales del mes (ej. jornada lunes a viernes sin festivos: 20, 21,
 *    22 o 23) y el resultado se paga por los domingos y festivos del período.
 *
 * ── Qué hace esta función y qué NO hace ─────────────────────────────────────
 * Es PURA: no lee fecha, calendario ni base de datos. El calendario de festivos
 * llega como parámetro; si el llamador no puede confirmar que cubre el año, el
 * resultado queda `verificar` (el cálculo se entrega igual, como estimación).
 *
 * NO resuelve, y por eso marca `verificar` en vez de decidir:
 *  - cómo tratar las inasistencias dentro del período (no hay dictamen citado
 *    en el repositorio): con `diasNoTrabajados > 0` el resultado es `verificar`;
 *  - un festivo que cae sábado en jornada de 5 días: no se cuenta y se avisa;
 *  - conceptos de remuneración cuyo carácter (diario/accesorio) es dudoso: no
 *    entran a la base; se informa además `montoSiSeIncluyenDudosos`.
 *    (La jurisprudencia es cambiante: la Corte Suprema, en unificación
 *    Rol 7.717-2019, flexibilizó el requisito de devengo diario.)
 *  - la incidencia de la semana corrida en horas extra (Art. 45 inc. final),
 *    finiquito y feriado: pendiente, ver informe.
 *
 * Redondeo declarado: el monto se calcula como base × días de descanso ÷
 * divisor y se redondea UNA vez al peso entero (CLP no usa decimales).
 */

export type RegimenSemanaCorrida =
  /** Remunerado exclusivamente por día (sueldo diario, tratos, comisiones). */
  | "solo_dia"
  /** Sueldo mensual + parte variable: la semana corrida va solo sobre lo variable. */
  | "mensual_con_variable"
  /** Sueldo mensual fijo sin parte variable: no genera semana corrida. */
  | "mensual_fijo";

/** `true` entra a la base, `false` queda fuera, `"verificar"` lo decide RR.HH. */
export type AfectoSemanaCorrida = boolean | "verificar";

export interface ConceptoVariable {
  id: string;
  concepto: string;
  /** Monto devengado en el período, en pesos. */
  monto: number;
  afecto: AfectoSemanaCorrida;
}

export interface InputSemanaCorrida {
  /** Período de pago, "YYYY-MM". */
  periodo: string;
  regimen: RegimenSemanaCorrida;
  /** Días a la semana en que legalmente debe laborar (distribución de la jornada). */
  diasLaborablesSemana: 5 | 6;
  /** Festivos legales "YYYY-MM-DD". */
  festivos: readonly string[];
  /** ¿El calendario `festivos` está completo para el año del período? */
  calendarioConfirmado: boolean;
  /** Inicio de la relación laboral dentro del período ("YYYY-MM-DD"), si ingresó ese mes. */
  desde?: string;
  /** Término de la relación laboral dentro del período ("YYYY-MM-DD"), si terminó ese mes. */
  hasta?: string;
  conceptos: readonly ConceptoVariable[];
  /** Solo `solo_dia`: suma de las remuneraciones diarias devengadas (sueldo diario × días trabajados). */
  remuneracionDiariaDevengada?: number;
  /** Días del período que debió laborar y no laboró (licencia, permiso, falta). */
  diasNoTrabajados?: number;
}

export interface ResultadoSemanaCorrida {
  /** Monto a pagar, en pesos enteros. 0 si no hay derecho o falta el divisor. */
  monto: number;
  estado: "calculado" | "verificar" | "sin_derecho";
  /** Suma de lo devengado que entra a la base. */
  baseDevengada: number;
  /** Días en que debió laborar en el período (sin domingos ni festivos). */
  divisor: number;
  domingos: number;
  /** Festivos en día laborable, sin contar los que caen en domingo. */
  festivosLaborables: number;
  /** domingos + festivosLaborables: los días que se pagan. */
  diasPagables: number;
  /** baseDevengada ÷ divisor, con 2 decimales solo para mostrar. */
  valorDia: number;
  conceptosIncluidos: string[];
  conceptosExcluidos: string[];
  conceptosAVerificar: string[];
  /** Monto si los conceptos dudosos se incluyeran. Igual a `monto` si no hay dudosos. */
  montoSiSeIncluyenDudosos: number;
  avisos: string[];
  fuente: string[];
}

export const FUENTE_SEMANA_CORRIDA: readonly string[] = [
  "Código del Trabajo, Art. 45 (Ley 20.281, DO 21-07-2008)",
  "Dirección del Trabajo, Ord. N° 6555 (14-12-2015) y dictamen N° 0110/001 (08-01-2009)",
];

const DIA_MS = 86_400_000;

function aMsUTC(iso: string): number | undefined {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return undefined;
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

function rangoPeriodo(periodo: string): { desde: number; hasta: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  return {
    desde: Date.UTC(anio, mes - 1, 1),
    hasta: Date.UTC(anio, mes, 0), // último día del mes
  };
}

function aISO(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Resultado neutro cuando no hay derecho o el período es inválido. */
function sinCalculo(
  estado: ResultadoSemanaCorrida["estado"],
  aviso: string,
): ResultadoSemanaCorrida {
  return {
    monto: 0,
    estado,
    baseDevengada: 0,
    divisor: 0,
    domingos: 0,
    festivosLaborables: 0,
    diasPagables: 0,
    valorDia: 0,
    conceptosIncluidos: [],
    conceptosExcluidos: [],
    conceptosAVerificar: [],
    montoSiSeIncluyenDudosos: 0,
    avisos: [aviso],
    fuente: [...FUENTE_SEMANA_CORRIDA],
  };
}

function montoDe(base: number, dias: number, divisor: number): number {
  if (divisor <= 0 || base <= 0 || dias <= 0) return 0;
  return Math.round((base * dias) / divisor);
}

/**
 * Calcula la semana corrida del período. Ver el encabezado del archivo para
 * la fuente y lo que queda `verificar`.
 */
export function calcularSemanaCorrida(
  input: InputSemanaCorrida,
): ResultadoSemanaCorrida {
  if (input.regimen === "mensual_fijo") {
    return sinCalculo(
      "sin_derecho",
      "Sueldo mensual fijo sin remuneración variable: el Art. 45 no genera pago adicional.",
    );
  }

  const rango = rangoPeriodo(input.periodo);
  if (!rango) {
    return sinCalculo("verificar", `Período inválido «${input.periodo}»; se espera YYYY-MM.`);
  }

  const inicioVigencia = input.desde ? aMsUTC(input.desde) : undefined;
  const finVigencia = input.hasta ? aMsUTC(input.hasta) : undefined;
  const desde = inicioVigencia !== undefined ? Math.max(rango.desde, inicioVigencia) : rango.desde;
  const hasta = finVigencia !== undefined ? Math.min(rango.hasta, finVigencia) : rango.hasta;
  if (hasta < desde) {
    return sinCalculo("sin_derecho", "La relación laboral no toca el período.");
  }

  const festivos = new Set(input.festivos);
  const avisos: string[] = [];
  let domingos = 0;
  let festivosLaborables = 0;
  let diasLaborables = 0;
  let festivosEnSabadoJornada5 = 0;

  for (let ms = desde; ms <= hasta; ms += DIA_MS) {
    const dow = new Date(ms).getUTCDay(); // 0 = domingo
    const esFestivo = festivos.has(aISO(ms));
    if (dow === 0) {
      domingos += 1;
      continue;
    }
    const esDiaDeTrabajo = dow !== 6 || input.diasLaborablesSemana === 6;
    if (!esDiaDeTrabajo) {
      // Sábado de una jornada de 5 días: ni divisor ni día pagable.
      if (esFestivo) festivosEnSabadoJornada5 += 1;
      continue;
    }
    if (esFestivo) {
      festivosLaborables += 1;
    } else {
      diasLaborables += 1;
    }
  }

  if (festivosEnSabadoJornada5 > 0) {
    avisos.push(
      `${festivosEnSabadoJornada5} festivo(s) caen en sábado de una jornada de 5 días: no se pagan ni entran al divisor. Verificar el criterio de la Dirección del Trabajo para este caso.`,
    );
  }
  if (!input.calendarioConfirmado) {
    avisos.push(
      "El calendario de festivos no está confirmado para este año: el cálculo es una estimación.",
    );
  }
  if ((input.diasNoTrabajados ?? 0) > 0) {
    avisos.push(
      `Hay ${input.diasNoTrabajados} día(s) no trabajado(s) en el período. El tratamiento de las inasistencias no está codificado (no hay dictamen citado): verificar antes de pagar.`,
    );
  }

  const incluidos: string[] = [];
  const excluidos: string[] = [];
  const aVerificar: string[] = [];
  let baseConfirmada = 0;
  let baseDudosa = 0;
  for (const c of input.conceptos) {
    const monto = Math.max(0, Number.isFinite(c.monto) ? c.monto : 0);
    if (c.afecto === true) {
      baseConfirmada += monto;
      incluidos.push(c.concepto);
    } else if (c.afecto === false) {
      excluidos.push(c.concepto);
    } else {
      baseDudosa += monto;
      aVerificar.push(c.concepto);
    }
  }
  if (aVerificar.length > 0) {
    avisos.push(
      `Concepto(s) de carácter dudoso fuera de la base: ${aVerificar.join(", ")}. Defina si son remuneración variable de devengo diario.`,
    );
  }

  let base = baseConfirmada;
  if (input.regimen === "solo_dia") {
    base += Math.max(0, input.remuneracionDiariaDevengada ?? 0);
  }
  const baseConDudosos = base + baseDudosa;

  // Divisor = días en que debió laborar. Un festivo en día laborable es un día
  // de descanso, así que no entra al divisor (Ord. 6555: 20-23 en lunes a viernes).
  const divisorEfectivo = diasLaborables;
  const diasPagables = domingos + festivosLaborables;

  if (divisorEfectivo <= 0) {
    avisos.push("El período no tiene días laborables: no se puede calcular el promedio.");
  }

  const monto = montoDe(base, diasPagables, divisorEfectivo);
  const montoDudosos = montoDe(baseConDudosos, diasPagables, divisorEfectivo);

  const estado: ResultadoSemanaCorrida["estado"] =
    avisos.length > 0 ? "verificar" : "calculado";

  return {
    monto,
    estado,
    baseDevengada: base,
    divisor: divisorEfectivo,
    domingos,
    festivosLaborables,
    diasPagables,
    valorDia:
      divisorEfectivo > 0 ? Math.round((base / divisorEfectivo) * 100) / 100 : 0,
    conceptosIncluidos: incluidos,
    conceptosExcluidos: excluidos,
    conceptosAVerificar: aVerificar,
    montoSiSeIncluyenDudosos: montoDudosos,
    avisos,
    fuente: [...FUENTE_SEMANA_CORRIDA],
  };
}

const sinAcentos = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Sugerencia de clasificación de un concepto de haber para la semana corrida.
 * Es solo una sugerencia: RR.HH. puede cambiarla en la ficha.
 *  - `true`: tratos, destajo, bonos de producción, comisiones (variables de devengo diario).
 *  - `false`: lo que la ley excluye (gratificaciones, aguinaldos, bonificaciones de carácter
 *    accesorio o extraordinario) y lo que no es remuneración (Art. 41: colación,
 *    movilización, viáticos, asignaciones de desgaste).
 *  - `"verificar"`: todo lo demás (por ejemplo horas extra o un «bono» sin más descripción).
 */
export function clasificarConceptoSemanaCorrida(
  concepto: string,
): AfectoSemanaCorrida {
  const t = sinAcentos(concepto);
  if (/\b(trato|destajo|comision|comisiones|produccion|sobreproduccion|por obra)\b/.test(t)) {
    return true;
  }
  if (
    /(gratificacion|aguinaldo|bonificacion|indemnizacion|finiquito|colacion|movilizacion|viatico|desgaste|perdida de caja|termino de obra|termino de faena|bono anual|bono de navidad|fiestas patrias)/.test(
      t,
    )
  ) {
    return false;
  }
  return "verificar";
}
