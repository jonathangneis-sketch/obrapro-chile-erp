"use client";

import { Loader2, RefreshCw } from "lucide-react";
import type { HealthScore } from "@/hooks/useProjectAI";

function colorNivel(score: number): string {
  if (score >= 85) return "var(--status-success)";
  if (score >= 70) return "var(--status-info)";
  if (score >= 50) return "var(--status-warning)";
  return "var(--status-error)";
}

/**
 * Gauge y desglose del estado de la obra. El score lo calcula el servidor con
 * datos reales; esta vista solo lo presenta y nunca inventa un valor.
 */
export function SaludObra({
  health,
  cargando,
  error,
  onRecargar,
}: {
  health: HealthScore | null;
  cargando: boolean;
  error: string | null;
  onRecargar: () => void;
}) {
  if (cargando && !health) {
    return (
      <div
        className="flex min-h-32 items-center justify-center gap-2 text-caption text-[var(--text-secondary)]"
        role="status"
      >
        <Loader2 size={15} className="animate-spin" aria-hidden />
        Leyendo el estado de la obra…
      </div>
    );
  }

  if (!health) {
    return (
      <div className="py-2">
        <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
          Todavía no hay datos suficientes para calcular el estado de la obra.
        </p>
        {error && (
          <p
            className="mt-2 text-caption leading-relaxed text-[var(--status-error)]"
            role="alert"
          >
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={onRecargar}
          className="mt-4 inline-flex min-h-9 items-center gap-2 border border-[var(--border-default)] px-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
        >
          <RefreshCw size={12} aria-hidden />
          Reintentar
        </button>
      </div>
    );
  }

  const color = colorNivel(health.score);
  const barras = [
    { etiqueta: "Costo", valor: health.breakdown.costo, max: 40 },
    { etiqueta: "RDIs", valor: health.breakdown.rdis, max: 20 },
    { etiqueta: "Partes", valor: health.breakdown.partes, max: 20 },
    { etiqueta: "Cobro", valor: health.breakdown.cobro, max: 20 },
  ];

  return (
    <div>
      <div className="flex items-center gap-4">
        <div
          className="relative flex h-20 w-20 shrink-0 items-center justify-center"
          style={{
            background: `conic-gradient(${color} ${health.score * 3.6}deg, var(--bg-elevated) 0)`,
          }}
          role="img"
          aria-label={`Estado de la obra: ${health.score} de 100, ${health.nivel}`}
        >
          <div className="absolute inset-[5px] flex flex-col items-center justify-center bg-[var(--bg-surface)]">
            <span className="font-mono text-titulo font-bold tabular-nums text-[var(--text-primary)]">
              {health.score}
            </span>
            <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
              / 100
            </span>
          </div>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Estado de la obra
          </p>
          <p className="mt-2 font-display text-titulo font-semibold" style={{ color }}>
            {health.nivel}
          </p>
          <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
            Calculado con los datos actuales de esta obra.
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {barras.map((b) => (
          <li key={b.etiqueta}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-secondary)]">
                {b.etiqueta}
              </span>
              <span className="font-mono text-caption tabular-nums text-[var(--text-muted)]">
                {b.valor}/{b.max}
              </span>
            </div>
            <div className="mt-2 h-1.5 bg-[var(--bg-elevated)]" aria-hidden>
              <div
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, (b.valor / b.max) * 100))}%`,
                  background: color,
                }}
              />
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onRecargar}
        disabled={cargando}
        className="mt-4 inline-flex min-h-9 items-center gap-2 border border-[var(--border-default)] px-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:border-[var(--text-primary)] hover:text-[var(--text-primary)] disabled:opacity-40"
      >
        <RefreshCw
          size={12}
          className={cargando ? "animate-spin" : undefined}
          aria-hidden
        />
        Actualizar estado
      </button>
    </div>
  );
}
