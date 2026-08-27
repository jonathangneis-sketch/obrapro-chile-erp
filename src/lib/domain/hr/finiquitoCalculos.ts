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

import { aplicarTopeImponible, TOPE_IMPONIBLE_UF } from "./previredIndicadores";

/** Causales de término soportadas por el finiquito (ver `Finiquito.causal` en `@/types/rrhh`). */
export type CausalFiniquito = "159_1" | "159_2" | "159_4" | "159_5" | "160" | "161";

/**
 * Causales que dan derecho a indemnización por años de servicio + aviso
 * previo (Art. 161 CT — necesidades de la empresa). Única fuente: antes vivía
 * duplicada como constante local de `FiniquitoFormModal.tsx`; el finiquito
 * masivo por cierre de obra necesita el mismo criterio para no calcular
 * indemnización donde no corresponde (159 N°5, fin de obra/faena, NO da
 * derecho a indemnización por años de servicio).
 */
export const CAUSALES_CON_INDEMNIZACION: readonly CausalFiniquito[] = ["161"];

/** Etiquetas legales de cada causal — fuente única para todos los selectores de finiquito (individual y masivo). */
export const CAUSAL_FINIQUITO_LABELS: Record<CausalFiniquito, string> = {
  "159_1": "Art. 159 N°1 — Mutuo acuerdo de las partes",
  "159_2": "Art. 159 N°2 — Renuncia voluntaria del trabajador",
  "159_4": "Art. 159 N°4 — Vencimiento del plazo convenido",
  "159_5": "Art. 159 N°5 — Conclusión del trabajo o servicio (fin de obra o faena)",
  "160": "Art. 160 — Caducidad (sin derecho a indemnización)",
  "161": "Art. 161 — Necesidades de la empresa",
};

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

  let meses =
    (fechaTermino.getFullYear() - fechaIngreso.getFullYear()) * 12 +
    (fechaTermino.getMonth() - fechaIngreso.getMonth());
  if (fechaTermino.getDate() < fechaIngreso.getDate()) meses -= 1;
  if (meses < 0) meses = 0;

  const aniosCompletos = Math.floor(meses / 12);
  const mesesResto = meses % 12;
  const anios = mesesResto > 6 ? aniosCompletos + 1 : aniosCompletos;

  return Math.min(anios, 11); // Tope Art. 163 CT: 11 años (330 días)
}

/**
 * "Última remuneración mensual" para efectos indemnizatorios (Art. 172 CT),
 * topada a 90 UF — el MISMO tope numérico que el imponible previsional
 * (TOPE_IMPONIBLE_UF), pero es una coincidencia de valor, no la misma norma:
 * acá aplica por Art. 172, no por DL 3.500. El tope aplica tanto a la
 * indemnización por años de servicio como a la sustitutiva de aviso previo.
 */
export function calcularBaseIndemnizatoria(
  ultimaRemuneracionMensual: number,
  valorUF: number | null,
): number {
  if (ultimaRemuneracionMensual <= 0) return 0;
  if (!valorUF) return ultimaRemuneracionMensual; // sin UF del día: no se puede aplicar tope, se avisa en el llamador
  return aplicarTopeImponible(ultimaRemuneracionMensual, TOPE_IMPONIBLE_UF, valorUF);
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
 * Feriado proporcional (Art. 73 CT) — SIMPLIFICADO: 1,25 días hábiles por
 * mes trabajado desde el último aniversario laboral (15 días hábiles / 12
 * meses), sin considerar feriado ya tomado ni feriado progresivo (Art. 68,
 * +1 día cada 3 años en la misma empresa tras 10 años). Si el trabajador
 * tiene un historial de `PeriodoVacacion` registrado, ese historial debe
 * primar sobre esta estimación.
 */
export function calcularFeriadoProporcional(
  sueldoBase: number,
  fechaIngreso: Date,
  fechaTermino: Date,
): number {
  if (fechaTermino <= fechaIngreso || sueldoBase <= 0) return 0;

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
  const diasFeriado = 1.25 * mesesProporcionales; // 15 días hábiles / 12 meses

  const valorDiario = sueldoBase / 30;
  return Math.round(valorDiario * diasFeriado);
}

export interface FiniquitoSugerido {
  tieneDerechoIndemnizacion: boolean;
  indemnizacion: number;
  aviso: number;
  feriado: number;
  /** indemnizacion + aviso + feriado. */
  total: number;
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
}): FiniquitoSugerido {
  const { sueldoBase, fechaIngreso, fechaTermino, causal, valorUF } = params;
  const tieneDerechoIndemnizacion = CAUSALES_CON_INDEMNIZACION.includes(causal);

  const feriado = calcularFeriadoProporcional(sueldoBase, fechaIngreso, fechaTermino);
  const indemnizacion = tieneDerechoIndemnizacion
    ? calcularIndemnizacionAniosServicio(sueldoBase, fechaIngreso, fechaTermino, valorUF)
    : 0;
  const aviso = tieneDerechoIndemnizacion
    ? calcularIndemnizacionAvisoPrevio(sueldoBase, valorUF)
    : 0;

  return {
    tieneDerechoIndemnizacion,
    indemnizacion,
    aviso,
    feriado,
    total: indemnizacion + aviso + feriado,
  };
}
