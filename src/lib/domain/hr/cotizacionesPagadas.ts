/**
 * OBRAPRO CHILE — Cotizaciones previsionales EFECTIVAMENTE PAGADAS
 *
 * Agrupa y suma, a partir de liquidaciones de sueldo YA EMITIDAS
 * (`LiquidacionSueldo`), las cotizaciones que realmente se pagaron —a
 * diferencia de un cálculo teórico con las tasas vigentes hoy: cada
 * liquidación es un snapshot histórico con la tasa/institución que aplicaba
 * en su propio periodo (ver `DescuentoPrevisional.porcentaje` /
 * `.institucion` en `remuneracionesTypes.ts`), así que sumar sobre
 * liquidaciones reales es la única fuente correcta para dos casos de uso:
 *
 *  1. Certificado de Cotizaciones Previsionales de un trabajador — el
 *     documento que exige un subsidio habitacional (DS49/DS01) para
 *     acreditar cotizaciones pagadas en un rango de periodos.
 *  2. Comprobante de cotizaciones pagadas desglosado por obra — cuánto se
 *     pagó en leyes sociales (trabajador + empleador) por cada obra y
 *     periodo, usando `LiquidacionSueldo.proyectoId` (snapshot de la obra al
 *     momento de emitir, agregado en Fase A2).
 *
 * Funciones puras, sin I/O — el llamador (hook/página) resuelve qué
 * liquidaciones traer de Firestore y solo le pasa el arreglo ya cargado.
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";
import { sisPagadoAparte } from "./costoEmpleador";

// ---------------------------------------------------------------------------
// Filtro común: liquidaciones EMITIDAS (no borrador) dentro de un rango de
// periodos "YYYY-MM" inclusive. La comparación de string funciona porque el
// formato es fijo (año-mes) y por lo tanto ordena lexicográficamente igual
// que cronológicamente.
// ---------------------------------------------------------------------------

/**
 * Filtra liquidaciones que representan un pago real: nunca "borrador" (una
 * liquidación en borrador puede cambiar o no llegar a pagarse nunca) y
 * dentro del rango de periodo solicitado.
 */
export function filtrarLiquidacionesPagadas(
  liquidaciones: LiquidacionSueldo[],
  periodoDesde: string,
  periodoHasta: string,
): LiquidacionSueldo[] {
  return liquidaciones.filter(
    (l) =>
      l.estado !== "borrador" &&
      l.periodo >= periodoDesde &&
      l.periodo <= periodoHasta,
  );
}

// ---------------------------------------------------------------------------
// 1. Certificado de Cotizaciones Previsionales (por trabajador)
// ---------------------------------------------------------------------------

export interface FilaCotizacionPeriodo {
  periodo: string;
  afpInstitucion: string;
  afpMonto: number;
  saludInstitucion: string;
  saludMonto: number;
  afcMonto: number;
  totalPeriodo: number;
}

export interface ResumenCotizacionesTrabajador {
  filas: FilaCotizacionPeriodo[];
  totales: { afp: number; salud: number; afc: number; total: number };
  /** Cantidad de periodos con liquidación emitida encontrados en el rango. */
  cantidadPeriodos: number;
}

/**
 * Cotizaciones pagadas de UN trabajador en un rango de periodos, fila por
 * fila (una fila por liquidación emitida) más los totales del rango — listo
 * para imprimir en el certificado.
 *
 * Ordena por periodo ascendente: un certificado de cotizaciones se lee
 * cronológicamente, no en el orden en que las liquidaciones llegaron de
 * Firestore.
 */
export function resumenCotizacionesTrabajador(
  liquidaciones: LiquidacionSueldo[],
  periodoDesde: string,
  periodoHasta: string,
): ResumenCotizacionesTrabajador {
  const filas: FilaCotizacionPeriodo[] = filtrarLiquidacionesPagadas(
    liquidaciones,
    periodoDesde,
    periodoHasta,
  )
    .sort((a, b) => a.periodo.localeCompare(b.periodo))
    .map((l) => {
      const afpMonto = l.descuentoAFP?.monto ?? 0;
      const saludMonto = l.descuentoSalud?.monto ?? 0;
      const afcMonto = l.descuentoSeguroCesantia ?? 0;
      return {
        periodo: l.periodo,
        afpInstitucion: l.descuentoAFP?.institucion ?? "—",
        afpMonto,
        saludInstitucion: l.descuentoSalud?.institucion ?? "—",
        saludMonto,
        afcMonto,
        totalPeriodo: afpMonto + saludMonto + afcMonto,
      };
    });

  const totales = filas.reduce(
    (acc, f) => ({
      afp: acc.afp + f.afpMonto,
      salud: acc.salud + f.saludMonto,
      afc: acc.afc + f.afcMonto,
      total: acc.total + f.totalPeriodo,
    }),
    { afp: 0, salud: 0, afc: 0, total: 0 },
  );

  return { filas, totales, cantidadPeriodos: filas.length };
}

// ---------------------------------------------------------------------------
// 2. Comprobante de cotizaciones pagadas por OBRA (agregado organización)
// ---------------------------------------------------------------------------

export interface FilaCotizacionObra {
  /** `null` = liquidaciones sin `proyectoId` asignado — se reportan aparte, nunca se ocultan. */
  proyectoId: string | null;
  periodo: string;
  cantidadTrabajadores: number;
  // Cargo del trabajador (ya descontado del líquido)
  afpTrabajador: number;
  saludTrabajador: number;
  afcTrabajador: number;
  totalTrabajador: number;
  // Cargo del empleador (SIS + Mutual + AFC empleador + CCAF + Ley 21.735) — 0 si la
  // liquidación no tiene `costoEmpleador` (campo agregado ago-2026).
  sisEmpleador: number;
  mutualEmpleador: number;
  afcEmpleador: number;
  ccafEmpleador: number;
  /** Cotización del empleador de la reforma previsional (Ley 21.735). */
  reformaEmpleador: number;
  totalEmpleador: number;
  /** totalTrabajador + totalEmpleador — lo efectivamente enterado en cotizaciones por esa obra y periodo. */
  totalGeneral: number;
  /**
   * true si AL MENOS UNA liquidación del grupo no tiene `costoEmpleador`
   * (liquidaciones emitidas antes de que ese campo existiera) — en ese caso
   * `sisEmpleador`/`mutualEmpleador`/`afcEmpleador`/`ccafEmpleador` de esta
   * fila están SUBESTIMADOS, y la UI debe advertirlo en vez de mostrar un
   * total que parece completo sin serlo.
   */
  costoEmpleadorIncompleto: boolean;
}

/**
 * Cotizaciones pagadas por obra y periodo, agregando TODAS las liquidaciones
 * emitidas de la organización (ya filtradas por el llamador si aplica un
 * rango de fechas). Una fila por combinación obra+periodo.
 *
 * No requiere info de proyectos para calcular — el llamador resuelve
 * nombre/rutObra por `proyectoId` al presentar, esta función solo agrega
 * montos.
 */
export function resumenCotizacionesPorObra(
  liquidaciones: LiquidacionSueldo[],
): FilaCotizacionObra[] {
  const pagadas = liquidaciones.filter((l) => l.estado !== "borrador");

  const grupos = new Map<string, LiquidacionSueldo[]>();
  for (const l of pagadas) {
    const clave = `${l.proyectoId ?? "__sin_obra__"}::${l.periodo}`;
    const arr = grupos.get(clave);
    if (arr) arr.push(l);
    else grupos.set(clave, [l]);
  }

  const filas: FilaCotizacionObra[] = [];
  for (const grupo of grupos.values()) {
    const proyectoId = grupo[0].proyectoId ?? null;
    const periodo = grupo[0].periodo;

    let afpTrabajador = 0;
    let saludTrabajador = 0;
    let afcTrabajador = 0;
    let sisEmpleador = 0;
    let mutualEmpleador = 0;
    let afcEmpleador = 0;
    let ccafEmpleador = 0;
    let reformaEmpleador = 0;
    let costoEmpleadorIncompleto = false;

    for (const l of grupo) {
      afpTrabajador += l.descuentoAFP?.monto ?? 0;
      saludTrabajador += l.descuentoSalud?.monto ?? 0;
      afcTrabajador += l.descuentoSeguroCesantia ?? 0;
      if (l.costoEmpleador) {
        // Desde ago-2026 el SIS está dentro de la reforma (3,5 %): no se suma dos veces.
        sisEmpleador += sisPagadoAparte(l.periodo, l.costoEmpleador.sis);
        mutualEmpleador += l.costoEmpleador.mutual ?? 0;
        afcEmpleador += l.costoEmpleador.afcEmpleador ?? 0;
        ccafEmpleador += l.costoEmpleador.ccaf ?? 0;
        reformaEmpleador += l.costoEmpleador.reformaPrevisional?.total ?? 0;
      } else {
        costoEmpleadorIncompleto = true;
      }
    }

    const totalTrabajador = afpTrabajador + saludTrabajador + afcTrabajador;
    const totalEmpleador =
      sisEmpleador + mutualEmpleador + afcEmpleador + ccafEmpleador + reformaEmpleador;

    filas.push({
      proyectoId,
      periodo,
      cantidadTrabajadores: grupo.length,
      afpTrabajador,
      saludTrabajador,
      afcTrabajador,
      totalTrabajador,
      sisEmpleador,
      mutualEmpleador,
      afcEmpleador,
      ccafEmpleador,
      reformaEmpleador,
      totalEmpleador,
      totalGeneral: totalTrabajador + totalEmpleador,
      costoEmpleadorIncompleto,
    });
  }

  return filas.sort(
    (a, b) =>
      b.periodo.localeCompare(a.periodo) ||
      (a.proyectoId ?? "").localeCompare(b.proyectoId ?? ""),
  );
}

// ---------------------------------------------------------------------------
// Períodos de un rango (para consultar liquidaciones mes a mes)
// ---------------------------------------------------------------------------

const RE_PERIODO = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Lista los períodos "YYYY-MM" entre `desde` y `hasta` inclusive. Devuelve `[]`
 * si alguno es inválido o el rango está invertido, y se corta en `maximo`
 * períodos (por defecto 60) para no disparar cientos de consultas por un rango
 * mal tecleado. Permite consultar liquidaciones con igualdad por período (sin
 * índice compuesto ni el tope de 500 documentos de un listado global).
 */
export function periodosEnRango(desde: string, hasta: string, maximo = 60): string[] {
  if (!RE_PERIODO.test(desde) || !RE_PERIODO.test(hasta) || desde > hasta) return [];
  const out: string[] = [];
  let [y, m] = desde.split("-").map(Number);
  while (out.length < maximo) {
    const p = `${y}-${String(m).padStart(2, "0")}`;
    if (p > hasta) break;
    out.push(p);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}
