/**
 * OBRAPRO CHILE — Cálculos de finiquito (Código del Trabajo)
 *
 * Funciones puras para las indemnizaciones típicas de un finiquito por
 * necesidades de la empresa (Art. 161 CT). Antes de este módulo,
 * `finiquitos/page.tsx` dejaba estos campos como inputs manuales sin
 * ninguna fórmula de referencia — ahora se usan como VALOR SUGERIDO
 * editable, no como cifra final automática: un finiquito puede incluir
 * negociación, aniversarios laborales atípicos u otros ajustes que estas
 * funciones no cubren. Verificar con un contador/abogado laboral antes de
 * pagar un finiquito real.
 *
 * Fuente: Código del Trabajo Arts. 161, 163, 172, 73.
 * Verificado 2026-07-17:
 * https://www.dt.gob.cl/portal/1628/w3-article-60604.html
 */

import { aplicarTopeImponible } from "./previredIndicadores";

/**
 * Tope de la "última remuneración mensual" para indemnizaciones: 90 UF, fijado por el Art. 172
 * del Código del Trabajo. NO es el tope imponible previsional (que se reajusta cada año): si el
 * imponible cambia el 1-ene, este tope legal no se mueve con él.
 */
export const TOPE_INDEMNIZACION_UF = 90;

/**
 * Causales de término soportadas por el finiquito (ver `Finiquito.causal` en `@/types/rrhh`).
 *
 * Ampliado 2026-10-08: faltaban 159 N°3 (muerte del trabajador), 159 N°6
 * (caso fortuito o fuerza mayor), los numerales del Art. 160, el desahucio
 * (161 inc. 2°) y el 163 bis (liquidación concursal del empleador). "160" sin
 * numeral se mantiene para no romper finiquitos ya guardados.
 */
export type CausalFiniquito =
  | "159_1" | "159_2" | "159_3" | "159_4" | "159_5" | "159_6"
  | "160" | "160_1" | "160_2" | "160_3" | "160_4" | "160_5" | "160_6" | "160_7"
  | "161" | "161_2" | "163_bis";

/**
 * Causales que dan derecho a indemnización por años de servicio (Art. 163:
 * solo el término por el inciso 1° del Art. 161; Art. 163 bis lo extiende a
 * la liquidación concursal). El desahucio (161 inc. 2°) da aviso previo pero
 * NO indemnización por años, salvo que se haya pactado.
 */
export const CAUSALES_CON_INDEMNIZACION: readonly CausalFiniquito[] = ["161", "163_bis"];

/** Causales que obligan a 30 días de aviso o a pagar la sustitutiva (Arts. 161, 162, 163 bis). */
export const CAUSALES_CON_AVISO_PREVIO: readonly CausalFiniquito[] = ["161", "161_2", "163_bis"];

/** Etiquetas legales de cada causal — fuente única para todos los selectores de finiquito (individual y masivo). */
/**
 * Causal que se puede sugerir SIN equivocarse según el tipo de contrato:
 * por faena → fin de la obra (Art. 159 N°5); plazo fijo → vencimiento del plazo
 * (Art. 159 N°4). Para un contrato indefinido (o subcontrato) NO hay causal por
 * defecto: elegir mal deja sin indemnización ni aviso a quien sí los tenía
 * (exposición a demanda por despido injustificado), así que se obliga a elegir.
 */
export function causalSugeridaPorContrato(
  tipoContrato: "indefinido" | "plazo_fijo" | "por_faena" | "subcontrato" | undefined,
): CausalFiniquito | undefined {
  if (tipoContrato === "por_faena") return "159_5";
  if (tipoContrato === "plazo_fijo") return "159_4";
  return undefined;
}

export const CAUSAL_FINIQUITO_LABELS: Record<CausalFiniquito, string> = {
  "159_1": "Art. 159 N°1 — Mutuo acuerdo de las partes",
  "159_2": "Art. 159 N°2 — Renuncia voluntaria del trabajador",
  "159_3": "Art. 159 N°3 — Muerte del trabajador",
  "159_4": "Art. 159 N°4 — Vencimiento del plazo convenido",
  "159_5": "Art. 159 N°5 — Conclusión del trabajo o servicio (fin de obra o faena)",
  "159_6": "Art. 159 N°6 — Caso fortuito o fuerza mayor",
  "160": "Art. 160 — Caducidad (sin numeral)",
  "160_1": "Art. 160 N°1 — Conductas indebidas de carácter grave",
  "160_2": "Art. 160 N°2 — Negociaciones prohibidas en el contrato",
  "160_3": "Art. 160 N°3 — No concurrencia injustificada (2 días seguidos, 2 lunes o 3 días en el mes)",
  "160_4": "Art. 160 N°4 — Abandono del trabajo",
  "160_5": "Art. 160 N°5 — Actos u omisiones temerarias que afecten la seguridad",
  "160_6": "Art. 160 N°6 — Perjuicio material intencional en instalaciones o bienes",
  "160_7": "Art. 160 N°7 — Incumplimiento grave de las obligaciones del contrato",
  "161": "Art. 161 inc. 1° — Necesidades de la empresa",
  "161_2": "Art. 161 inc. 2° — Desahucio (cargos de exclusiva confianza)",
  "163_bis": "Art. 163 bis — Liquidación concursal del empleador",
};

/**
 * Plazo para enviar la carta de aviso del Art. 162: 3 días hábiles desde la
 * separación (6 en caso fortuito, 159 N°6). En el Art. 161 la carta va con
 * 30 días de anticipación o se paga la sustitutiva. Renuncia, mutuo acuerdo y
 * muerte no llevan carta del empleador.
 */
export function plazoCartaAviso(causal: CausalFiniquito): { requiere: boolean; diasHabiles: number | null; anticipacion30: boolean } {
  if (causal === "159_1" || causal === "159_2" || causal === "159_3") {
    return { requiere: false, diasHabiles: null, anticipacion30: false };
  }
  if (CAUSALES_CON_AVISO_PREVIO.includes(causal)) {
    return { requiere: true, diasHabiles: null, anticipacion30: true };
  }
  return { requiere: true, diasHabiles: causal === "159_6" ? 6 : 3, anticipacion30: false };
}

/**
 * Años de servicio para efectos del Art. 163 CT: años completos + 1 si la
 * fracción final supera 6 meses, con tope de 11 años (330 días de
 * remuneración). Continuidad de servicio simple — no considera
 * interrupciones/reincorporaciones.
 */
export function calcularAniosServicioIndemnizables(
  fechaIngreso: Date,
  fechaTermino: Date,
): number {
  if (fechaTermino <= fechaIngreso) return 0;

  // Art. 163: la indemnización exige que el contrato haya estado vigente
  // "un año o más". Antes, 7 meses ya daban 1 año (fracción > 6 meses) aunque
  // el trabajador no tuviera derecho a nada.
  if (!cumpleAnioDeServicio(fechaIngreso, fechaTermino)) return 0;

  let meses =
    (fechaTermino.getFullYear() - fechaIngreso.getFullYear()) * 12 +
    (fechaTermino.getMonth() - fechaIngreso.getMonth());
  if (fechaTermino.getDate() < fechaIngreso.getDate()) meses -= 1;
  if (meses < 0) meses = 0;

  const aniosCompletos = Math.floor(meses / 12);
  const mesesResto = meses % 12;

  // Art. 163 exige fracción "superior a seis meses", no "de seis meses o
  // más": seis meses justos NO suman año, seis meses y un día SÍ. Antes se
  // comparaba solo `mesesResto > 6`, así que una fracción de 6 meses y 19
  // días se redondeaba hacia abajo y el trabajador perdía un año entero de
  // indemnización. Como `meses` ya descontó el mes incompleto más arriba,
  // hay días por sobre los meses exactos cuando el día del término es mayor
  // que el día de ingreso.
  const hayDiasSobreLosMesesExactos = fechaTermino.getDate() > fechaIngreso.getDate();
  const fraccionSuperaSeisMeses =
    mesesResto > 6 || (mesesResto === 6 && hayDiasSobreLosMesesExactos);
  const anios = fraccionSuperaSeisMeses ? aniosCompletos + 1 : aniosCompletos;

  return Math.min(anios, 11); // Tope Art. 163 CT: 11 años (330 días)
}

/** true si entre ingreso y término hay al menos un año calendario completo. */
export function cumpleAnioDeServicio(fechaIngreso: Date, fechaTermino: Date): boolean {
  const aniversario = new Date(fechaIngreso.getFullYear() + 1, fechaIngreso.getMonth(), fechaIngreso.getDate());
  return fechaTermino.getTime() >= aniversario.getTime();
}

/**
 * Indemnización por término de contrato por obra o faena (Art. 163 inc. 3°,
 * Ley 21.122): días de remuneración por cada mes trabajado y fracción superior
 * a 15 días, cuando el contrato terminó por la causal 159 N°5, duró al menos un
 * mes y se celebró desde el 1-ene-2019. Los días por mes dependen de la FECHA
 * DE CELEBRACIÓN del contrato (art. 23 transitorio, gradualidad):
 *
 *   1-ene-2019 a 30-jun-2020  → 1 día por mes
 *   1-jul-2020 a 30-jun-2021  → 1,5 días
 *   1-jul-2021 a 31-dic-2021  → 2 días
 *   desde 1-ene-2022          → 2,5 días
 *
 * Fuente: Dirección del Trabajo, "Indemnización por término de contrato de
 * obra o faena", https://dt.gob.cl/portal/1628/w3-article-118059.html
 * (consultada 2026-12-11; cita Código del Trabajo arts. 163 y 159 N°5, art. 23
 * transitorio y Dictamen 954/9 de 15-03-2019). Base: la del Art. 172 (tope 90
 * UF), igual que la de años de servicio. La página NO menciona tope de meses
 * (se aplica sin tope) ni cómo tratar una fracción de exactamente 15 días (se
 * trata como "no superior": no suma el mes). El empleador puede descontar su
 * aporte al seguro de cesantía: NO se aplica aquí (se informa aparte) porque la
 * página tampoco lo confirma — pendiente con abogado laboral.
 * Se usa la fecha de INICIO del contrato como fecha de celebración.
 */
export const INICIO_LEY_21122 = new Date(2019, 0, 1);

/** Escala de la Ley 21.122 (art. 23 transitorio): desde qué fecha de celebración rigen cuántos días por mes. */
export const ESCALA_LEY_21122: readonly { desde: Date; diasPorMes: number }[] = [
  { desde: new Date(2022, 0, 1), diasPorMes: 2.5 },
  { desde: new Date(2021, 6, 1), diasPorMes: 2 },
  { desde: new Date(2020, 6, 1), diasPorMes: 1.5 },
  { desde: new Date(2019, 0, 1), diasPorMes: 1 },
];

/** Días de remuneración por mes trabajado según la fecha de celebración del contrato; 0 si es anterior al 1-ene-2019. */
export function diasPorMesObraFaena(fechaCelebracion: Date): number {
  const t = fechaCelebracion.getTime();
  if (Number.isNaN(t)) return 0;
  const tramo = ESCALA_LEY_21122.find((e) => t >= e.desde.getTime());
  return tramo ? tramo.diasPorMes : 0;
}

/**
 * Fecha de la UF con que se aplica el tope de 90 UF de un finiquito: el último
 * día del mes ANTERIOR al pago (DT: "estará sujeta al límite de 90 unidades de
 * fomento del último día del mes anterior al pago",
 * https://dt.gob.cl/portal/1628/w3-article-60604.html, modificada 07-10-2021,
 * consultada 2026-12-11). Recibe la fecha de pago "YYYY-MM-DD" y devuelve
 * "YYYY-MM-DD"; `null` si la fecha no es válida.
 */
export function fechaUFTopeFiniquito(fechaPagoISO: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaPagoISO);
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const real = new Date(Date.UTC(anio, mes - 1, dia));
  if (real.getUTCFullYear() !== anio || real.getUTCMonth() !== mes - 1 || real.getUTCDate() !== dia) {
    return null;
  }
  // Día 0 del mes de pago = último día del mes anterior.
  return new Date(Date.UTC(anio, mes - 1, 0)).toISOString().slice(0, 10);
}

export function mesesParaObraFaena(fechaInicio: Date, fechaTermino: Date): number {
  if (fechaTermino <= fechaInicio) return 0;
  let meses =
    (fechaTermino.getFullYear() - fechaInicio.getFullYear()) * 12 +
    (fechaTermino.getMonth() - fechaInicio.getMonth());
  if (fechaTermino.getDate() < fechaInicio.getDate()) meses -= 1;
  if (meses < 0) meses = 0;
  // Días sobre los meses completos.
  const ancla = new Date(fechaInicio.getFullYear(), fechaInicio.getMonth() + meses, fechaInicio.getDate());
  const diasResto = Math.round((fechaTermino.getTime() - ancla.getTime()) / 86_400_000);
  return meses + (diasResto > 15 ? 1 : 0);
}

export function calcularIndemnizacionObraFaena(
  remuneracion: number,
  fechaInicioContrato: Date,
  fechaTermino: Date,
  valorUF: number | null,
): number {
  if (fechaInicioContrato < INICIO_LEY_21122) return 0;
  const unMesDespues = new Date(fechaInicioContrato.getFullYear(), fechaInicioContrato.getMonth() + 1, fechaInicioContrato.getDate());
  if (fechaTermino < unMesDespues) return 0; // vigente al menos un mes
  const meses = mesesParaObraFaena(fechaInicioContrato, fechaTermino);
  const base = calcularBaseIndemnizatoria(remuneracion, valorUF);
  return Math.round((base / 30) * diasPorMesObraFaena(fechaInicioContrato) * meses);
}

/**
 * "Última remuneración mensual" para efectos indemnizatorios (Art. 172 CT),
 * topada a 90 UF por el Art. 172 (`TOPE_INDEMNIZACION_UF`). Hoy coincide en valor con el tope
 * imponible previsional, pero es otra norma (DL 3.500) y se reajusta aparte. El tope aplica tanto a la
 * indemnización por años de servicio como a la sustitutiva de aviso previo.
 */
export function calcularBaseIndemnizatoria(
  ultimaRemuneracionMensual: number,
  valorUF: number | null,
): number {
  if (ultimaRemuneracionMensual <= 0) return 0;
  if (!valorUF) return ultimaRemuneracionMensual; // sin UF del día: no se puede aplicar tope, se avisa en el llamador
  return aplicarTopeImponible(ultimaRemuneracionMensual, TOPE_INDEMNIZACION_UF, valorUF);
}

/**
 * Indemnización por años de servicio (Art. 163 CT): base indemnizatoria
 * (topada a 90 UF) × años de servicio (tope 11).
 */
export function calcularIndemnizacionAniosServicio(
  sueldoBase: number,
  fechaIngreso: Date,
  fechaTermino: Date,
  valorUF: number | null,
): number {
  const anios = calcularAniosServicioIndemnizables(fechaIngreso, fechaTermino);
  const base = calcularBaseIndemnizatoria(sueldoBase, valorUF);
  return Math.round(base * anios);
}

/**
 * Indemnización sustitutiva del aviso previo (Art. 162 CT): un mes de la
 * base indemnizatoria (topada a 90 UF), cuando el empleador no dio el aviso
 * con 30 días de anticipación exigido para la causal Art. 161.
 */
export function calcularIndemnizacionAvisoPrevio(
  sueldoBase: number,
  valorUF: number | null,
): number {
  return Math.round(calcularBaseIndemnizatoria(sueldoBase, valorUF));
}

/**
 * Art. 69 CT: para efectos del feriado, el día sábado se considera SIEMPRE
 * inhábil. Los festivos se pasan por `esFestivo` porque este módulo no tiene
 * calendario de feriados legales — sin ese callback el resultado es un piso,
 * nunca un valor inflado.
 */
export function esDiaHabilParaFeriado(
  dia: Date,
  esFestivo?: (fecha: Date) => boolean,
): boolean {
  const diaSemana = dia.getDay(); // 0 domingo, 6 sábado
  if (diaSemana === 0 || diaSemana === 6) return false;
  return !(esFestivo?.(dia) ?? false);
}

/**
 * Convierte días HÁBILES de feriado a días CORRIDOS, que es lo que se paga.
 *
 * Criterio de la Dirección del Trabajo (Art. 73 CT): los días hábiles se
 * cuentan en el calendario a partir del día siguiente al término del
 * contrato, y el período comprende además los sábados, domingos y festivos
 * que caigan dentro. Por eso 7,5 días hábiles NO se pagan como 7,5 días de
 * sueldo: ocupan más días corridos.
 *
 * La parte fraccionaria de día hábil se paga como fracción de un día.
 */
export function diasHabilesFeriadoADiasCorridos(
  diasHabiles: number,
  fechaTermino: Date,
  esFestivo?: (fecha: Date) => boolean,
): number {
  if (diasHabiles <= 0) return 0;
  const habilesEnteros = Math.floor(diasHabiles);
  const fraccion = diasHabiles - habilesEnteros;

  let diasCorridos = 0;
  let habilesContados = 0;
  const cursor = new Date(fechaTermino.getTime());
  // Tope de seguridad: ni el feriado acumulado máximo (30 hábiles) llega a
  // 100 días corridos; evita un bucle infinito si `esFestivo` marcara todo.
  const MAX_DIAS_CORRIDOS = 400;
  while (habilesContados < habilesEnteros && diasCorridos < MAX_DIAS_CORRIDOS) {
    cursor.setDate(cursor.getDate() + 1);
    diasCorridos += 1;
    if (esDiaHabilParaFeriado(cursor, esFestivo)) habilesContados += 1;
  }

  return diasCorridos + fraccion;
}

/**
 * Feriado proporcional (Art. 73 CT): 1,25 días hábiles por mes trabajado
 * desde el último aniversario laboral (15 días hábiles / 12 meses),
 * convertidos a días corridos para pagarlos.
 *
 * Corregido 2026-09-20: antes multiplicaba los días HÁBILES por el valor del
 * día CORRIDO (sueldo/30), mezclando dos unidades distintas y pagando de
 * menos alrededor de un 30%. Ahora los hábiles se llevan a corridos según el
 * criterio de la DT antes de valorizarlos.
 *
 * Sigue sin considerar feriado ya tomado ni feriado progresivo (Art. 68). Si
 * el trabajador tiene historial de `PeriodoVacacion` registrado, ese
 * historial debe primar sobre esta estimación.
 */
export function calcularFeriadoProporcional(
  sueldoBase: number,
  fechaIngreso: Date,
  fechaTermino: Date,
  esFestivo?: (fecha: Date) => boolean,
): number {
  if (fechaTermino <= fechaIngreso || sueldoBase <= 0) return 0;

  const diasHabiles = diasHabilesFeriadoProporcional(fechaIngreso, fechaTermino);
  const diasCorridos = diasHabilesFeriadoADiasCorridos(
    diasHabiles,
    fechaTermino,
    esFestivo,
  );

  const valorDiario = sueldoBase / 30;
  return Math.round(valorDiario * diasCorridos);
}

/**
 * Días HÁBILES de feriado proporcional (Art. 73 CT): 1,25 por mes trabajado
 * desde el último aniversario laboral. Sin convertir a corridos: para sumar
 * otros días hábiles (feriado pendiente) antes de la conversión.
 */
export function diasHabilesFeriadoProporcional(
  fechaIngreso: Date,
  fechaTermino: Date,
): number {
  if (fechaTermino <= fechaIngreso) return 0;

  // Mes/día del último aniversario laboral (mismo mes/día que fechaIngreso,
  // en el año más reciente que sea <= fechaTermino).
  let ultimoAniversario = new Date(
    fechaTermino.getFullYear(),
    fechaIngreso.getMonth(),
    fechaIngreso.getDate(),
  );
  if (ultimoAniversario > fechaTermino) {
    ultimoAniversario = new Date(
      fechaTermino.getFullYear() - 1,
      fechaIngreso.getMonth(),
      fechaIngreso.getDate(),
    );
  }
  if (ultimoAniversario < fechaIngreso) ultimoAniversario = fechaIngreso;

  const diasDesdeAniversario = Math.max(
    0,
    Math.round(
      (fechaTermino.getTime() - ultimoAniversario.getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );
  const mesesProporcionales = diasDesdeAniversario / 30;
  return 1.25 * mesesProporcionales; // 15 días hábiles / 12 meses
}

export interface FiniquitoSugerido {
  tieneDerechoIndemnizacion: boolean;
  indemnizacion: number;
  /** Ley 21.122: término de contrato por obra o faena (159 N°5). */
  indemnizacionObraFaena: number;
  aviso: number;
  feriado: number;
  /** indemnizacion + obra/faena + aviso + feriado. */
  total: number;
  /**
   * Qué base se usó para las indemnizaciones. "solo_sueldo_base" significa
   * que el llamador no informó la última remuneración mensual del Art. 172 y
   * se cayó al sueldo base — el monto queda SUBESTIMADO, porque el Art. 172
   * manda incluir gratificación y todo lo demás que se perciba mensualmente
   * (excluye horas extra y lo esporádico). La UI debe advertirlo en vez de
   * mostrar la cifra como si fuera definitiva.
   */
  baseUsada: "art172" | "solo_sueldo_base";
}

/**
 * Calcula el finiquito SUGERIDO completo de un trabajador — compone las tres
 * fórmulas de arriba con el mismo criterio de causal en un solo lugar.
 *
 * Único motor: usado tanto por `FiniquitoFormModal` (finiquito individual)
 * como por el finiquito masivo por cierre de obra, para que un mismo
 * trabajador nunca obtenga un monto sugerido distinto según por dónde se
 * calcule — el mismo problema que ya se corrigió para liquidaciones
 * (ver `liquidacionEngine.ts`).
 */
export function calcularFiniquitoSugerido(params: {
  sueldoBase: number;
  fechaIngreso: Date;
  fechaTermino: Date;
  causal: CausalFiniquito;
  valorUF: number | null;
  /**
   * Última remuneración mensual del Art. 172 CT: sueldo + gratificación +
   * toda cantidad percibida mensualmente, EXCLUYENDO horas extraordinarias,
   * asignación familiar y beneficios esporádicos o anuales. Si no se informa
   * se usa el sueldo base y el resultado lo declara en `baseUsada`.
   */
  remuneracionMensualArt172?: number;
  /**
   * true si el empleador dio el aviso de 30 días del Art. 162. En ese caso NO
   * corresponde la indemnización sustitutiva. Por defecto false, que es el
   * caso más común en término por necesidades de la empresa.
   */
  avisoPrevioOtorgado?: boolean;
  /** Marca los festivos legales al convertir el feriado a días corridos. */
  esFestivo?: (fecha: Date) => boolean;
  /** Tipo de contrato: la indemnización de la Ley 21.122 solo aplica a "por_faena". */
  tipoContrato?: string;
  /**
   * Días HÁBILES de feriado de períodos anteriores aún no tomados. Se pagan
   * junto al proporcional (Art. 73). Antes no se sumaban.
   */
  diasFeriadoPendientes?: number;
}): FiniquitoSugerido {
  const { sueldoBase, fechaIngreso, fechaTermino, causal, valorUF } = params;
  const tieneDerechoIndemnizacion = CAUSALES_CON_INDEMNIZACION.includes(causal);

  const art172 = params.remuneracionMensualArt172;
  const baseRemuneracion = art172 && art172 > 0 ? art172 : sueldoBase;
  const baseUsada: FiniquitoSugerido["baseUsada"] =
    art172 && art172 > 0 ? "art172" : "solo_sueldo_base";

  // Feriado pendiente + proporcional: se suman los días HÁBILES y se llevan
  // a corridos UNA sola vez, como un único período que parte el día
  // siguiente al término (criterio DT, Art. 73 CT). Corregido 2026-12-30:
  // antes cada concepto se convertía por separado desde ese mismo día y los
  // fines de semana se contaban dos veces (término viernes, 2 + 2 hábiles →
  // 4 + 4 = 8 corridos en vez de 6).
  const pendientes = Math.max(0, params.diasFeriadoPendientes ?? 0);
  const habilesFeriado =
    diasHabilesFeriadoProporcional(fechaIngreso, fechaTermino) + pendientes;
  const feriado =
    sueldoBase > 0 && habilesFeriado > 0
      ? Math.round(
          (sueldoBase / 30) *
            diasHabilesFeriadoADiasCorridos(habilesFeriado, fechaTermino, params.esFestivo),
        )
      : 0;
  const indemnizacionObraFaena =
    causal === "159_5" && params.tipoContrato === "por_faena"
      ? calcularIndemnizacionObraFaena(baseRemuneracion, fechaIngreso, fechaTermino, valorUF)
      : 0;
  const indemnizacion = tieneDerechoIndemnizacion
    ? calcularIndemnizacionAniosServicio(baseRemuneracion, fechaIngreso, fechaTermino, valorUF)
    : 0;
  const aviso =
    CAUSALES_CON_AVISO_PREVIO.includes(causal) && !params.avisoPrevioOtorgado
      ? calcularIndemnizacionAvisoPrevio(baseRemuneracion, valorUF)
      : 0;

  return {
    tieneDerechoIndemnizacion,
    indemnizacion,
    indemnizacionObraFaena,
    aviso,
    feriado,
    total: indemnizacion + indemnizacionObraFaena + aviso + feriado,
    baseUsada,
  };
}
