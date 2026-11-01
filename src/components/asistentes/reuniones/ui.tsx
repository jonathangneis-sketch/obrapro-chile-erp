import { B2BPanel } from "@/components/b2b/B2BPanel";
"use client";

/**
 * Primitivas visuales del asistente de reuniones. Sobrio: tinta, papel y grises;
 * esquinas rectas; sin sombras. Los `--status-*` solo para estados reales
 * (verificada / no verificada / vencido).
 */
import type { ReactNode } from "react";

export const BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40";
export const BTN_SEC =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40";
export const BTN_MINI =
  "inline-flex min-h-11 items-center justify-center gap-1.5 border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:border-[var(--text-primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40";
export const INPUT =
  "w-full min-h-11 border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-secondary)]";

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">{etiqueta}</span>
      {children}
      {ayuda ? <span className="mt-1 block text-[11.5px] text-[var(--text-muted)]">{ayuda}</span> : null}
    </label>
  );
}

export function Panel({ titulo, nota, acciones, children }: { titulo: string; nota?: ReactNode; acciones?: ReactNode; children: ReactNode }) {
  return (
    <B2BPanel className="border-[var(--border-default)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--text-primary)]">{titulo}</h2>
          {nota ? <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">{nota}</p> : null}
        </div>
        {acciones ? <div className="flex flex-wrap items-center gap-2">{acciones}</div> : null}
      </header>
      <div className="p-4">{children}</div>
    </B2BPanel>
  );
}

/** Estado vacío honesto: dice qué falta y qué hacer, sin relleno. */
export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-[var(--border-default)] p-5 text-center">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">{titulo}</p>
      {children ? <div className="mx-auto mt-2 max-w-xl text-[13px] leading-relaxed text-[var(--text-secondary)]">{children}</div> : null}
    </div>
  );
}

export function Etiqueta({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "ok" | "alerta" | "tinta" }) {
  const estilo =
    tono === "ok"
      ? "border-[var(--status-success)] text-[var(--status-success)]"
      : tono === "alerta"
        ? "border-[var(--status-error)] text-[var(--status-error)]"
        : tono === "tinta"
          ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]"
          : "border-[var(--border-default)] text-[var(--text-secondary)]";
  return (
    <span className={`inline-flex items-center border px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-widest ${estilo}`}>
      {children}
    </span>
  );
}

export function Aviso({ children, tono = "info" }: { children: ReactNode; tono?: "info" | "alerta" }) {
  return (
    <p
      role={tono === "alerta" ? "alert" : "status"}
      className={`border-l-2 bg-[var(--bg-elevated)] px-3 py-2 text-[12.5px] leading-relaxed text-[var(--text-primary)] ${
        tono === "alerta" ? "border-[var(--status-error)]" : "border-[var(--primary)]"
      }`}
    >
      {children}
    </p>
  );
}

export function fechaCL(iso: string | null | undefined): string {
  return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : "—";
}
