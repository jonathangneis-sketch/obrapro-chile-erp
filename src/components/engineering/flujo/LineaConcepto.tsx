import type { ReactNode } from "react";
import { B2BBadge, type B2BBadgeTono } from "@/components/b2b/B2BBadge";

/** Una línea por concepto del cálculo: nombre, resultado y estado. El detalle va plegado aparte. */
export function LineaConcepto({
  concepto,
  valor,
  estado,
  tono = "neutro",
  nota,
}: {
  concepto: string;
  valor: ReactNode;
  estado?: string;
  tono?: B2BBadgeTono;
  nota?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border-b border-[var(--border-subtle)] py-4 last:border-b-0">
      <span className="min-w-[10rem] flex-1 text-cuerpo text-[var(--text-secondary)]">
        {concepto}
      </span>
      <span className="font-mono text-cuerpo font-bold tabular-nums text-[var(--text-primary)]">
        {valor}
      </span>
      {estado && <B2BBadge tono={tono}>{estado}</B2BBadge>}
      {nota && (
        <span className="w-full text-caption text-[var(--text-muted)]">{nota}</span>
      )}
    </li>
  );
}

/** «Ver cálculo detallado»: fórmulas, tablas y herramientas completas, plegadas por defecto. */
export function DetallePlegable({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <details className="group border border-[var(--border-default)] bg-[var(--bg-surface)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
        {titulo}
        <span
          aria-hidden
          className="text-[var(--text-muted)] transition-transform group-open:rotate-90"
        >
          ▸
        </span>
      </summary>
      <div className="border-t border-[var(--border-default)] p-4">
        {children}
      </div>
    </details>
  );
}
