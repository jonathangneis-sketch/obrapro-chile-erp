import { ETIQUETA_SEVERIDAD, type Severidad } from "@/lib/domain/asistentes/contratos/constantes";

/** Severidad: la alta usa el color de error (estado real); media y baja, tinta y gris. */
export function ChipSeveridad({ severidad }: { severidad: Severidad }) {
  const estilo =
    severidad === "alta"
      ? "border-[var(--status-error)] text-[var(--status-error)]"
      : severidad === "media"
        ? "border-[var(--text-primary)] text-[var(--text-primary)]"
        : "border-[var(--border-default)] text-[var(--text-muted)]";
  return (
    <span className={`inline-flex items-center border px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-widest ${estilo}`}>
      Severidad {ETIQUETA_SEVERIDAD[severidad].toLowerCase()}
    </span>
  );
}
