/**
 * RIC N°03, 5.1.3 — caída de tensión por tramo y acumulada.
 *
 * Texto del pliego (RIC N°03 V1.1, 5.1.3): «La sección de los alimentadores,
 * subalimentadores y conductores será tal que la caída de tensión provocada por
 * la corriente máxima que circula por ellos […] no exceda del 3 % de la tensión
 * nominal de la alimentación y la caída de tensión total en el punto de la
 * instalación más desfavorable no exceda del 5 % de dicha tensión.»
 *
 * RIC N°10, 5.1.5.2 remite a ese mismo punto para los circuitos finales.
 *
 * Función pura: recibe las caídas ya calculadas (el motor de circuitos y el
 * cálculo del alimentador las producen) y solo las combina. No contiene la
 * resistividad del cobre: esa constante vive en el motor que calcula cada
 * caída y queda «verificar» allí mientras no se coteje su fuente.
 *
 * Regla de honestidad: una caída no declarada nunca se interpreta como 0 %.
 */

import type { EstadoRegla } from "./verificador";

/** RIC N°03, 5.1.3 — caída máxima de cada tramo (alimentador o circuito). */
export const LIMITE_CAIDA_TRAMO_PCT = 3;
/** RIC N°03, 5.1.3 — caída total en el punto más desfavorable. */
export const LIMITE_CAIDA_TOTAL_PCT = 5;

export const FUENTE_CAIDA_TRAMO =
  "RIC N°03 5.1.3 (RIC N°10 5.1.5.2 remite a él)";
export const FUENTE_CAIDA_TOTAL = "RIC N°03 5.1.3";

export type EstadoCaida = Exclude<EstadoRegla, "no_aplica">;

export interface CaidaCircuitoEntrada {
  id: string;
  /** Caída del circuito final (%), o null/undefined si no está calculada. */
  caidaPct?: number | null;
}

export interface EntradaCaidaAcumulada {
  /** Caída del alimentador hasta el tablero (%); sin dato → «verificar». */
  caidaAlimentadorPct?: number | null;
  circuitos: CaidaCircuitoEntrada[];
  /**
   * Límite del alimentador (%). 3 % por RIC N°03 5.1.3; un edificio sujeto a
   * RIC N°14 lo baja a 2 % (RIC N°14 5.1.1) y lo informa quien llama.
   */
  limiteAlimentadorPct?: number;
}

export interface CaidaCircuitoResultado {
  id: string;
  caidaCircuitoPct: number | null;
  /** Alimentador + circuito; null si falta alguno de los dos. */
  totalPct: number | null;
  estadoTramo: EstadoCaida;
  estadoTotal: EstadoCaida;
}

export interface ResultadoCaidaAcumulada {
  alimentador: { pct: number | null; estado: EstadoCaida; limitePct: number };
  circuitos: CaidaCircuitoResultado[];
  /** Circuito en el punto más desfavorable (mayor total o, sin alimentador, mayor caída propia). */
  peor: CaidaCircuitoResultado | null;
  /** Estado de la exigencia de 5 % total. */
  estadoTotal: EstadoCaida;
  /** Estado de la exigencia de 3 % en los circuitos finales. */
  estadoTramos: EstadoCaida;
  limiteTramoPct: number;
  limiteTotalPct: number;
}

function valido(n: number | null | undefined): number | null {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
}

function combinar(estados: EstadoCaida[]): EstadoCaida {
  if (estados.length === 0) return "verificar";
  if (estados.includes("incumple")) return "incumple";
  if (estados.includes("verificar")) return "verificar";
  return "cumple";
}

/**
 * Combina la caída del alimentador con la de cada circuito final.
 *
 *  - Tramo (circuito o alimentador): ≤ 3 %; sin dato → «verificar».
 *  - Total por circuito: alimentador + circuito ≤ 5 %. Si falta el
 *    alimentador, el total queda «verificar», salvo que el circuito por sí
 *    solo ya supere el 5 %: entonces incumple con cualquier alimentador.
 */
export function verificarCaidaAcumulada(
  e: EntradaCaidaAcumulada,
): ResultadoCaidaAcumulada {
  const limiteAlim = e.limiteAlimentadorPct ?? LIMITE_CAIDA_TRAMO_PCT;
  const alim = valido(e.caidaAlimentadorPct);
  const estadoAlim: EstadoCaida =
    alim === null ? "verificar" : alim <= limiteAlim ? "cumple" : "incumple";

  const circuitos: CaidaCircuitoResultado[] = e.circuitos.map((c) => {
    const pct = valido(c.caidaPct);
    const estadoTramo: EstadoCaida =
      pct === null
        ? "verificar"
        : pct <= LIMITE_CAIDA_TRAMO_PCT
          ? "cumple"
          : "incumple";
    let totalPct: number | null = null;
    let estadoTotal: EstadoCaida = "verificar";
    if (pct !== null && alim !== null) {
      totalPct = alim + pct;
      estadoTotal = totalPct <= LIMITE_CAIDA_TOTAL_PCT ? "cumple" : "incumple";
    } else if (pct !== null && pct > LIMITE_CAIDA_TOTAL_PCT) {
      estadoTotal = "incumple";
    }
    return {
      id: c.id,
      caidaCircuitoPct: pct,
      totalPct,
      estadoTramo,
      estadoTotal,
    };
  });

  const clave = (c: CaidaCircuitoResultado) =>
    c.totalPct ?? c.caidaCircuitoPct ?? -1;
  const peor =
    circuitos
      .filter((c) => c.caidaCircuitoPct !== null)
      .reduce<CaidaCircuitoResultado | null>(
        (m, c) => (m === null || clave(c) > clave(m) ? c : m),
        null,
      ) ?? null;

  return {
    alimentador: { pct: alim, estado: estadoAlim, limitePct: limiteAlim },
    circuitos,
    peor,
    estadoTotal: combinar(circuitos.map((c) => c.estadoTotal)),
    estadoTramos: combinar(circuitos.map((c) => c.estadoTramo)),
    limiteTramoPct: LIMITE_CAIDA_TRAMO_PCT,
    limiteTotalPct: LIMITE_CAIDA_TOTAL_PCT,
  };
}

const pct = (n: number) =>
  `${n.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;

/** Texto de detalle para el hallazgo de caída total. */
export function detalleCaidaTotal(r: ResultadoCaidaAcumulada): string {
  if (r.circuitos.length === 0) {
    return "Sin caídas de circuitos calculadas: completa el cuadro de cargas.";
  }
  const p = r.peor;
  if (!p || p.caidaCircuitoPct === null) {
    return "Ningún circuito tiene su caída calculada.";
  }
  if (r.alimentador.pct === null) {
    return p.caidaCircuitoPct > LIMITE_CAIDA_TOTAL_PCT
      ? `${p.id}: el circuito solo ya cae ${pct(p.caidaCircuitoPct)}, sobre ${LIMITE_CAIDA_TOTAL_PCT} % con cualquier alimentador.`
      : `Falta la caída del alimentador: el circuito más desfavorable (${p.id}) cae ${pct(p.caidaCircuitoPct)}; el alimentador puede aportar hasta ${pct(LIMITE_CAIDA_TOTAL_PCT - p.caidaCircuitoPct)}.`;
  }
  return `Punto más desfavorable: ${p.id} · alimentador ${pct(r.alimentador.pct)} + circuito ${pct(p.caidaCircuitoPct)} = ${pct(p.totalPct ?? 0)} (máx. ${LIMITE_CAIDA_TOTAL_PCT} %).`;
}

/** Texto de detalle para el hallazgo de 3 % por circuito final. */
export function detalleCaidaTramos(r: ResultadoCaidaAcumulada): string {
  const exceden = r.circuitos.filter((c) => c.estadoTramo === "incumple");
  if (exceden.length > 0) {
    return `Sobre ${LIMITE_CAIDA_TRAMO_PCT} %: ${exceden
      .map((c) => `${c.id} (${pct(c.caidaCircuitoPct ?? 0)})`)
      .join(", ")}.`;
  }
  const sinDato = r.circuitos.filter((c) => c.estadoTramo === "verificar");
  if (r.circuitos.length === 0) return "Sin circuitos con caída calculada.";
  if (sinDato.length > 0) {
    return `Sin caída calculada: ${sinDato.map((c) => c.id).join(", ")}.`;
  }
  return `Mayor caída de circuito: ${pct(Math.max(...r.circuitos.map((c) => c.caidaCircuitoPct ?? 0)))}.`;
}
