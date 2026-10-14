/**
 * Lookahead → Plan semanal: convierte restricciones abiertas en tarjetas de
 * seguimiento (acción EXPLÍCITA del usuario; nada se crea solo).
 *
 * Decisiones:
 *  - La tarjeta NO se vincula a la actividad del Gantt (`tareaGanttId:
 *    "sin-vincular"`): el sincronizador de Lean promedia el avance de todas las
 *    tarjetas de una tarea, y una tarjeta de "liberar restricción" en 0 %
 *    arrastraría el avance real de la actividad. El vínculo queda en `origen`.
 *  - El id es determinístico (`lh-<hash de la restricción>`): crear dos veces
 *    la misma restricción es idempotente, no duplica.
 *  - Fecha límite = el inicio de la actividad (la restricción debe estar libre
 *    antes), o la fecha de liberación si no hay inicio; nunca una fecha supuesta.
 */

import { compararFechas, formatoCorto } from "./fechas";
import type { ActividadEvaluada, Restriccion, ResultadoLookahead, TipoRestriccion } from "./tipos";

export const ETIQUETA_TIPO: Record<TipoRestriccion, string> = {
  material: "Material",
  mano_obra: "Mano de obra / cuadrilla",
  equipo: "Equipo",
  diseno_rfi: "Diseño / RDI",
  permiso: "Permiso",
  predecesora: "Predecesora",
  otro: "Otra",
  dato_faltante: "Dato faltante",
};

export interface SeleccionRestriccion {
  actividadId: string;
  restriccionId: string;
}

export interface TarjetaSeguimiento {
  id: string;
  tareaGanttId: "sin-vincular";
  nombreTarea: string;
  descripcion: string;
  estado: "POR_HACER";
  cuadrilla: string;
  fechaInicioPropuesta: string;
  fechaFinPropuesta: string;
  restricciones: string[];
  porcentajeAvance: 0;
  origen: { asistente: "lookahead"; actividadId: string; restriccionId: string; tipo: TipoRestriccion };
  creadoEn: string;
  actualizadoEn: string;
}

export type MotivoOmision = "no_existe" | "ya_tiene_tarjeta";

export interface ResultadoTarjetas {
  tarjetas: TarjetaSeguimiento[];
  omitidas: { restriccionId: string; motivo: MotivoOmision }[];
}

/** Hash FNV-1a de 64 bits (dos mitades de 32), estable y sin dependencias. */
function hashEstable(texto: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0xcbf29ce4;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193) >>> 0;
    h2 = (h2 + h1) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

export function idTarjetaSeguimiento(restriccionId: string): string {
  return `lh-${hashEstable(restriccionId)}`;
}

function recortar(texto: string, max: number): string {
  return texto.length <= max ? texto : `${texto.slice(0, max - 1).trimEnd()}…`;
}

function fechaLimite(a: ActividadEvaluada, r: Restriccion, hoy: string): string {
  const base = a.inicio ?? r.fechaLiberacion ?? hoy;
  return compararFechas(base, hoy) < 0 ? hoy : base;
}

export function construirTarjetasSeguimiento(
  resultado: ResultadoLookahead,
  seleccion: readonly SeleccionRestriccion[],
  ahora: Date,
): ResultadoTarjetas {
  const porId = new Map<string, { a: ActividadEvaluada; r: Restriccion }>();
  for (const a of resultado.actividades) for (const r of a.restricciones) porId.set(r.id, { a, r });

  const tarjetas: TarjetaSeguimiento[] = [];
  const omitidas: ResultadoTarjetas["omitidas"] = [];
  const vistos = new Set<string>();
  const iso = ahora.toISOString();
  for (const sel of seleccion) {
    if (vistos.has(sel.restriccionId)) continue;
    vistos.add(sel.restriccionId);
    const hallada = porId.get(sel.restriccionId);
    if (!hallada || hallada.a.id !== sel.actividadId) {
      omitidas.push({ restriccionId: sel.restriccionId, motivo: "no_existe" });
      continue;
    }
    const { a, r } = hallada;
    if (r.tarjetaPlanSemanalId) {
      omitidas.push({ restriccionId: r.id, motivo: "ya_tiene_tarjeta" });
      continue;
    }
    const limite = fechaLimite(a, r, resultado.hoy);
    const compromiso = r.fechaLiberacion
      ? `Compromiso de liberación: ${formatoCorto(r.fechaLiberacion)}.`
      : r.fechaVencida
        ? `La fecha comprometida (${formatoCorto(r.fechaVencida)}) ya venció.`
        : "Sin fecha de liberación comprometida.";
    tarjetas.push({
      id: idTarjetaSeguimiento(r.id),
      tareaGanttId: "sin-vincular",
      nombreTarea: recortar(`Liberar: ${a.nombre}`, 120),
      descripcion: recortar(
        `Liberar restricción (${ETIQUETA_TIPO[r.tipo]}): ${r.descripcion} Necesaria para iniciar «${a.nombre}»${a.inicio ? ` el ${formatoCorto(a.inicio)}` : ""}. ${compromiso} Responsable según el dato de origen: ${r.responsable ?? "sin responsable asignado"}.`,
        900,
      ),
      estado: "POR_HACER",
      cuadrilla: r.responsable ?? "Sin cuadrilla",
      fechaInicioPropuesta: resultado.hoy,
      fechaFinPropuesta: limite,
      restricciones: [recortar(r.descripcion, 300)],
      porcentajeAvance: 0,
      origen: { asistente: "lookahead", actividadId: a.id, restriccionId: r.id, tipo: r.tipo },
      creadoEn: iso,
      actualizadoEn: iso,
    });
  }
  return { tarjetas, omitidas };
}
