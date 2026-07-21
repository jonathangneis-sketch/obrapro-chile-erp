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
