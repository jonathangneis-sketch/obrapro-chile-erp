/**
 * OBRAPRO CHILE — Aguinaldo proporcional (Fiestas Patrias / Navidad)
 *
 * ⚠ Aviso legal importante: a diferencia de la gratificación (Art. 50 CT) o
 * el feriado legal, el aguinaldo NO es un beneficio de pago obligatorio para
 * el sector privado según el Código del Trabajo. Es obligatorio por ley solo
 * para el sector PÚBLICO (se fija cada año en la ley de reajuste del sector
 * público). En el sector privado se paga únicamente cuando lo establece el
 * contrato individual, un convenio o contrato colectivo, o la política
 * interna de la empresa — y en ese caso, es ESE instrumento el que define el
 * monto base y la regla de proporcionalidad, no la ley.
 *
 * Esta función NO decide si corresponde pagar aguinaldo ni de cuánto: solo
 * calcula el prorrateo por días trabajados una vez que la empresa ya
 * decidió el monto base a otorgar (política interna o convenio). Reemplaza
 * el 8,3% fijo que hoy solo se usa para ESTIMAR el costo de mano de obra de
 * un presupuesto de obra (`src/lib/engines/apuEngine.ts`) — ese porcentaje
 * sigue existiendo y sigue siendo válido para ESE propósito (costeo
 * agregado de un presupuesto, donde no hay un trabajador identificado
 * todavía); lo que faltaba, y es lo que este módulo agrega, es el cálculo
 * REAL por trabajador dentro de una liquidación concreta.
 *
 * Proporcionalidad estándar de mercado: un trabajador que no completó el
 * periodo de referencia completo (por ingreso o egreso durante el año, o
 * por ausencias que el convenio descuente) recibe el aguinaldo proporcional
 * a los días trabajados dentro del periodo de referencia pactado, no el
 * monto completo.
 */

export type PeriodoAguinaldo = "fiestas_patrias" | "navidad";

export interface InputAguinaldoProporcional {
  /** Monto base del aguinaldo COMPLETO (fijado por política/convenio de la empresa), en CLP. */
  montoBase: number;
  /** Días trabajados por el trabajador dentro del periodo de referencia. */
  diasTrabajados: number;
  /** Días totales del periodo de referencia pactado. Por defecto 365 (año completo). */
  diasPeriodoReferencia?: number;
}

export interface ResultadoAguinaldoProporcional {
  montoBase: number;
  /** Fracción del periodo de referencia efectivamente trabajada (0 a 1). */
  proporcion: number;
  /** Monto proporcional a pagar, redondeado al peso entero. */
  monto: number;
}

export function calcularAguinaldoProporcional(
  input: InputAguinaldoProporcional,
): ResultadoAguinaldoProporcional {
  const montoBase = Math.max(0, input.montoBase || 0);
  const diasPeriodo =
    input.diasPeriodoReferencia && input.diasPeriodoReferencia > 0
      ? input.diasPeriodoReferencia
      : 365;

  if (montoBase <= 0) {
    return { montoBase, proporcion: 0, monto: 0 };
  }

  const diasTrabajados = Math.min(Math.max(0, input.diasTrabajados || 0), diasPeriodo);
  const proporcion = diasTrabajados / diasPeriodo;

  return {
    montoBase,
    proporcion,
    monto: Math.round(montoBase * proporcion),
  };
}

/**
 * Genera el item de haber (imponible — tratamiento estándar del aguinaldo
 * para efectos previsionales) para incluir el resultado en una liquidación.
 * El puente entre este módulo e `itemsLiquidacion.ts`.
 */
export function itemHaberAguinaldo(
  periodo: PeriodoAguinaldo,
  resultado: ResultadoAguinaldoProporcional,
): { id: string; concepto: string; tipo: "haber_imponible"; monto: number } {
  const concepto =
    periodo === "fiestas_patrias" ? "Aguinaldo Fiestas Patrias" : "Aguinaldo de Navidad";
  return { id: `aguinaldo-${periodo}`, concepto, tipo: "haber_imponible", monto: resultado.monto };
}
