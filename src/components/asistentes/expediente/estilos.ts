/** Clases compartidas del Cerebro del expediente (solo tokens `var(--…)`). */

export const inputClase =
  "block min-h-11 w-full min-w-0 rounded-none border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--primary)] disabled:opacity-50";

export const etiquetaClase =
  "mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]";

export const botonSecundarioClase =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40";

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
