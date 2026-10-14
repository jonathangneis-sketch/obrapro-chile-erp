/**
 * PPC (Porcentaje de Plan Cumplido) semanal — definición Lean / Last Planner:
 *
 *   PPC = actividades planificadas para la semana que se cumplieron
 *         ÷ actividades planificadas para la semana
 *
 * Lo calcula SIEMPRE el código desde las tarjetas del plan semanal; la IA solo
 * propone causas de incumplimiento y la persona las confirma.
 *
 * Criterios (documentados porque cambian el número):
 *  - Una tarjeta está «planificada» para una semana (lunes–domingo) si su fecha
 *    de término propuesta (`fechaFinPropuesta`) cae en ella: es el compromiso de
 *    haberla terminado esa semana. Sin fecha válida no entra (se informa).
 *  - «Cumplida» = estado TERMINADA. Se mide con el estado ACTUAL de la tarjeta
 *    (el tablero no guarda historial); por eso al confirmar el PPC en una
 *    reunión se guarda una foto de las tarjetas y el valor queda congelado.
 *  - Sin tarjetas planificadas el PPC es `null`: ni 0 % ni 100 %.
 */

import { diaDeSemana, lunesDe, soloFecha, sumarDias } from "./fechas";
import {
  CAUSAS_INCUMPLIMIENTO,
  esCausaValida,
  type CausaConfirmada,
  type CausaIncumplimiento,
  type ItemPareto,
  type ResultadoPpc,
  type SemanaLean,
  type TarjetaEnPpc,
  type TarjetaPlan,
} from "./tipos";

/** Semana lunes–domingo que contiene la fecha. */
export function semanaLean(fechaISO: string): SemanaLean {
  const inicio = lunesDe(fechaISO);
  return { inicio, fin: sumarDias(inicio, 6) };
}

/**
 * Semana que normalmente se revisa en una reunión: de lunes a miércoles se
 * revisa la semana ANTERIOR (recién cerrada); de jueves a domingo, la actual.
 * Es solo el valor inicial del selector: la persona puede cambiarlo.
 */
export function semanaPorDefecto(fechaReunionISO: string): SemanaLean {
  const dow = diaDeSemana(fechaReunionISO); // 0 = domingo
  const revisaAnterior = dow >= 1 && dow <= 3;
  return semanaLean(revisaAnterior ? sumarDias(fechaReunionISO, -7) : fechaReunionISO);
}

export function desplazarSemana(semana: SemanaLean, semanas: number): SemanaLean {
  return semanaLean(sumarDias(semana.inicio, semanas * 7));
}

/** Calcula el PPC de una semana a partir de las tarjetas del plan semanal. */
export function calcularPpc(tarjetas: readonly TarjetaPlan[], semana: SemanaLean): ResultadoPpc {
  const enSemana: TarjetaEnPpc[] = [];
  let sinFecha = 0;
  for (const t of tarjetas) {
    const fin = soloFecha(t.fechaFinPropuesta);
    if (!fin) {
      sinFecha++;
      continue;
    }
    if (fin < semana.inicio || fin > semana.fin) continue;
    enSemana.push({
      id: t.id,
      nombre: t.nombreTarea,
      cuadrilla: t.cuadrilla || undefined,
      estado: t.estado,
      cumplida: t.estado === "TERMINADA",
      fechaFin: fin,
      restricciones: (t.restricciones ?? []).filter((r) => typeof r === "string" && r.trim()),
    });
  }
  enSemana.sort((a, b) => a.fechaFin.localeCompare(b.fechaFin) || a.nombre.localeCompare(b.nombre, "es"));
  const planificadas = enSemana.length;
  const cumplidas = enSemana.filter((t) => t.cumplida).length;
  return {
    semana,
    planificadas,
    cumplidas,
    ppc: planificadas === 0 ? null : Math.round((cumplidas / planificadas) * 1000) / 10,
    tarjetas: enSemana,
    sinFecha,
  };
}

export function incumplidas(r: ResultadoPpc): TarjetaEnPpc[] {
  return r.tarjetas.filter((t) => !t.cumplida);
}

/**
 * Pareto de causas confirmadas: más frecuente primero (empate: orden de la
 * taxonomía, para que sea determinista) con porcentaje y acumulado.
 */
export function paretoCausas(causas: readonly Pick<CausaConfirmada, "causa">[]): ItemPareto[] {
  const total = causas.length;
  if (total === 0) return [];
  const cuenta = new Map<CausaIncumplimiento, number>();
  for (const c of causas) cuenta.set(c.causa, (cuenta.get(c.causa) ?? 0) + 1);
  const orden = [...cuenta.entries()].sort(
    (a, b) => b[1] - a[1] || CAUSAS_INCUMPLIMIENTO.indexOf(a[0]) - CAUSAS_INCUMPLIMIENTO.indexOf(b[0]),
  );
  let acum = 0;
  return orden.map(([causa, cantidad]) => {
    acum += cantidad;
    return {
      causa,
      cantidad,
      porcentaje: Math.round((cantidad / total) * 1000) / 10,
      acumulado: Math.round((acum / total) * 1000) / 10,
    };
  });
}

/**
 * Valida las causas que envía el cliente contra las tarjetas incumplidas que el
 * SERVIDOR calculó: solo se aceptan causas de tarjetas realmente incumplidas
 * (sin duplicar) y de la taxonomía. Devuelve las válidas y los motivos de las
 * descartadas, para informarlas y no tragárselas en silencio.
 */
export function validarCausas(
  causas: ReadonlyArray<{ tarjetaId: string; causa: string; nota?: string | null; origen?: string }>,
  resultado: ResultadoPpc,
): { validas: CausaConfirmada[]; descartadas: { tarjetaId: string; motivo: string }[] } {
  const ids = new Set(incumplidas(resultado).map((t) => t.id));
  const vistas = new Set<string>();
  const validas: CausaConfirmada[] = [];
  const descartadas: { tarjetaId: string; motivo: string }[] = [];
  for (const c of causas) {
    if (!ids.has(c.tarjetaId)) {
      descartadas.push({ tarjetaId: c.tarjetaId, motivo: "La tarjeta no está incumplida en esa semana." });
      continue;
    }
    if (vistas.has(c.tarjetaId)) {
      descartadas.push({ tarjetaId: c.tarjetaId, motivo: "Causa repetida para la misma tarjeta." });
      continue;
    }
    if (!esCausaValida(c.causa)) {
      descartadas.push({ tarjetaId: c.tarjetaId, motivo: "Causa fuera de la taxonomía." });
      continue;
    }
    vistas.add(c.tarjetaId);
    const nota = typeof c.nota === "string" ? c.nota.trim().slice(0, 300) : "";
    validas.push({
      tarjetaId: c.tarjetaId,
      causa: c.causa,
      ...(nota ? { nota } : {}),
      origen: c.origen === "ia" ? "ia" : "manual",
    });
  }
  return { validas, descartadas };
}
