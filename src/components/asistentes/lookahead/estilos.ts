/** Clases y etiquetas compartidas del Lookahead (solo tokens `var(--…)`). */

import type { EstadoActividad, TipoRestriccion } from "@/lib/domain/asistentes/lookahead/tipos";

export const inputClase =
  "block min-h-11 w-full min-w-0 rounded-none border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--primary)] disabled:opacity-50";

export const etiquetaClase =
  "mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]";

export const botonSecundarioClase =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40";

export const botonPrimarioClase =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--ink)] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40";

export const avisoClase =
  "border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]";

export const errorClase =
  "border border-[var(--status-error)] bg-[var(--bg-surface)] p-3 text-sm leading-relaxed text-[var(--status-error)]";

export const tituloBloqueClase =
  "font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]";

/**
 * Borde izquierdo por estado: el estado se lee por texto + ícono + grosor del
 * borde; el color de `--status-*` solo refuerza (no es lo único que lo dice).
 */
export const BORDE_ESTADO: Record<EstadoActividad, string> = {
  lista: "border-l-2 border-l-[var(--status-success)]",
  con_restriccion: "border-l-4 border-l-[var(--status-warning)]",
  bloqueada: "border-l-[6px] border-l-[var(--status-error)]",
};

export const PESO_TITULO_ESTADO: Record<EstadoActividad, string> = {
  lista: "font-medium",
  con_restriccion: "font-semibold",
  bloqueada: "font-bold",
};

export const ORDEN_ESTADO: Record<EstadoActividad, number> = { bloqueada: 0, con_restriccion: 1, lista: 2 };

export const ETIQUETA_ESTADO_UI: Record<EstadoActividad, string> = {
  lista: "Lista",
  con_restriccion: "Con restricción",
  bloqueada: "Bloqueada",
};

export const TIPOS_ORDEN: readonly TipoRestriccion[] = [
  "material",
  "mano_obra",
  "equipo",
  "diseno_rfi",
  "permiso",
  "predecesora",
  "otro",
  "dato_faltante",
];
