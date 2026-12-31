/**
 * OBRAPRO CHILE — Obligación previsional derivada del archivo Previred.
 *
 * Reglas puras del puente nómina → finanzas: qué liquidaciones se declaran,
 * cuánto suma lo declarado y cuándo vence el pago a Previred.
 *
 * Vive acá y no en la ruta de API por dos razones. Una: un `route.ts` de Next
 * solo puede exportar métodos HTTP, así que nada declarado ahí se puede
 * importar en un test. Dos: son reglas de dominio —plazo legal, qué cuenta
 * como declarable— y el proyecto pide que eso viva en `lib/domain`. Mismo
 * criterio que `edicionTrabajador.ts`.
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";

/** Período de remuneraciones en formato "YYYY-MM". */
const PERIODO_VALIDO = /^(\d{4})-(0[1-9]|1[0-2])$/;

/**
 * Día del mes siguiente en que vencen las cotizaciones cuando se pagan por
 * medios electrónicos (Previred). El plazo general del Art. 19 del DL 3.500
 * son los primeros 10 días del mes siguiente; el pago electrónico lo extiende
 * hasta el día 13.
 */
export const DIA_VENCIMIENTO_PREVIRED_ELECTRONICO = 13;

/**
 * ¿Esta liquidación se declara en el archivo Previred?
 *
 * Una liquidación en "borrador" puede cambiar o no llegar a pagarse nunca
 * —criterio ya establecido en `cotizacionesPagadas.ts` y aplicado en el
 * portal del trabajador, en costos-por-obra y en la emisión de nómina—. Si
 * entrara al archivo se le estaría declarando a Previred una cotización que
 * todavía no existe, y al puente de finanzas una deuda que quizá no nazca.
 */
export function esLiquidacionDeclarable(liq: Pick<LiquidacionSueldo, "estado">): boolean {
  return liq.estado !== "borrador";
}

/** Los conceptos que una fila del archivo Previred declara como cotización. */
export interface CotizacionesDeclaradas {
  /** Cargo del trabajador (ya descontado de su líquido). */
  afpTrabajador: number;
  saludTrabajador: number;
  cesantiaTrabajador: number;
  /** Cargo del empleador (se paga por sobre el sueldo). */
  sisEmpleador: number;
  mutualEmpleador: number;
  cesantiaEmpleador: number;
  /**
   * Resto de la cotización del empleador de la reforma (Ley 21.735) que declara
   * la fila: cuenta individual (campo 28), expectativa de vida (94) y rentabilidad
   * protegida (95). El SIS va aparte, en `sisEmpleador`. 0 si el período no la declara.
   */
  reformaSinSISEmpleador: number;
}

/**
 * Suma lo que UNA fila del archivo declara.
 *
 * Se suma exactamente lo que se escribe en el archivo —no se recalcula desde
 * la liquidación ni desde las tasas vigentes hoy— para que el total que llega
 * a Cuentas por Pagar sea, por construcción, idéntico a lo que se le declaró
 * a Previred. Si alguna vez difieren, es que el archivo cambió y este total
 * quedó atrás; que sean la misma operación lo vuelve imposible.
 */
export function sumarCotizacionesDeclaradas(c: CotizacionesDeclaradas): number {
  return (
    c.afpTrabajador +
    c.saludTrabajador +
    c.cesantiaTrabajador +
    c.sisEmpleador +
    c.mutualEmpleador +
    c.cesantiaEmpleador +
    c.reformaSinSISEmpleador
  );
}

/**
 * Fecha (ISO "YYYY-MM-DD") en que vence el pago de las cotizaciones de un
 * período.
 *
 * Se construye en UTC y se formatea desde los mismos campos UTC: usar
 * `new Date(anio, mes, dia)` (hora local) y luego `toISOString()` (UTC)
 * mezcla dos zonas y en Chile —UTC−3/−4— devuelve el día anterior. Es el
 * mismo error que se corrigió en `lreArchivo.ts`: pasa en UTC, falla en
 * Santiago.
 *
 * No se corre al día hábil siguiente cuando el 13 cae sábado, domingo o
 * feriado. Es deliberado: implicaría mantener el calendario de feriados
 * chilenos, y errar hacia una fecha ANTERIOR a la legal solo hace que la
 * cuenta se muestre vencida un día antes. Errar hacia adelante, en cambio,
 * mostraría como vigente una deuda ya vencida —que es la que genera multa.
 *
 * @throws si el período no tiene formato "YYYY-MM" con un mes real. Un
 *   período basura produciría `Invalid Date` y un `RangeError` opaco dentro
 *   de `toISOString()`; es mejor fallar acá, nombrando el valor recibido.
 */
export function fechaVencimientoPrevired(periodo: string): string {
  const match = PERIODO_VALIDO.exec(periodo);
  if (!match) {
    throw new Error(
      `Período previsional inválido: "${periodo}". Se espera "YYYY-MM" (por ejemplo "2026-08").`,
    );
  }
  const anio = Number(match[1]);
  const mes = Number(match[2]); // 1-12

  // `mes` (base 1) usado como índice base 0 apunta al mes SIGUIENTE, y
  // diciembre (12) desborda correctamente a enero del año siguiente.
  const vencimiento = new Date(
    Date.UTC(anio, mes, DIA_VENCIMIENTO_PREVIRED_ELECTRONICO),
  );

  const y = vencimiento.getUTCFullYear();
  const m = String(vencimiento.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vencimiento.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
