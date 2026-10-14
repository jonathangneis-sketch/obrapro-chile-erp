/** Clases compartidas del Revisor de contratos (solo tokens `var(--…)`, esquinas rectas, sin sombras). */

export const inputClase =
  "block min-h-11 w-full min-w-0 rounded-none border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--primary)] disabled:opacity-50";

export const etiquetaClase =
  "mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]";

export const botonPrimarioClase =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--ink)] px-4 py-2 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40";

export const botonSecundarioClase =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40";

export const botonMiniClase =
  "inline-flex min-h-11 items-center justify-center gap-1.5 border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:border-[var(--text-primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40";

export const avisoClase =
  "border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]";

export const errorClase =
  "border border-[var(--status-error)] bg-[var(--bg-surface)] p-3 text-sm leading-relaxed text-[var(--status-error)]";

/** Número en formato chileno. */
export const num = (n: number) => n.toLocaleString("es-CL");

export function formatoTamano(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1_000))} KB`;
  return `${(bytes / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} MB`;
}

/** Fecha/hora local legible: «14-10-2026 10:05». */
export function fechaLegible(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}
