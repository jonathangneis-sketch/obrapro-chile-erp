"use client";

/**
 * Primitivas del asistente «Reporte del domingo». Sobrio: tinta, papel y grises,
 * esquinas rectas, sin sombras ni degradados. Los `--status-*` solo para estados
 * reales (error). El naranja queda en la barra del aviso, como en el resto del ERP.
 */
import type { ReactNode } from "react";
import { B2BButton, B2BPanel } from "@/components/b2b";

export const CAMPO =
  "w-full min-h-11 border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 text-caption leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-secondary)]";

/** Botones con objetivo táctil de 44 px (se pasan a `B2BButton`). */
export const BOTON = "min-h-11 px-4";

export function Panel({
  titulo,
  nota,
  acciones,
  children,
}: {
  titulo: string;
  nota?: ReactNode;
  acciones?: ReactNode;
  children: ReactNode;
}) {
  return (
    <B2BPanel>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-4">
        <div className="min-w-0">
          <h2 className="font-mono text-caption font-bold uppercase tracking-[0.16em] text-[var(--text-primary)]">{titulo}</h2>
          {nota ? <p className="mt-2 text-caption text-[var(--text-secondary)]">{nota}</p> : null}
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
    <div className="border border-dashed border-[var(--border-default)] p-6 text-center">
      <p className="font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">{titulo}</p>
      {children ? <div className="mx-auto mt-2 max-w-xl text-caption leading-relaxed text-[var(--text-secondary)]">{children}</div> : null}
    </div>
  );
}

export function Aviso({ children, tono = "info" }: { children: ReactNode; tono?: "info" | "alerta" }) {
  return (
    <p
      role={tono === "alerta" ? "alert" : "status"}
      className={`border-l-2 bg-[var(--bg-elevated)] px-4 py-2 text-caption leading-relaxed text-[var(--text-primary)] ${
        tono === "alerta" ? "border-[var(--status-error)]" : "border-[var(--primary)]"
      }`}
    >
      {children}
    </p>
  );
}

export function Etiquetado({ etiqueta, children, ayuda, htmlFor }: { etiqueta: string; children: ReactNode; ayuda?: string; htmlFor?: string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-2 block font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
        {etiqueta}
      </label>
      {children}
      {ayuda ? <p className="mt-2 text-caption text-[var(--text-muted)]">{ayuda}</p> : null}
    </div>
  );
}

/** "14-10-2026 19:00" en hora de Chile desde un instante ISO. */
export function fechaHoraCL(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(",", "");
}

export const ETIQUETA_ESTADO = { borrador: "Borrador", revisado: "Revisado", emitido: "Emitido" } as const;

/**
 * Confirmación en línea (no un `window.confirm`): dice qué va a pasar y exige un
 * segundo clic explícito. Se usa antes de enviar un correo, emitir o reemplazar.
 */
export function Confirmacion({
  titulo,
  children,
  confirmar,
  ocupado,
  onConfirmar,
  onCancelar,
}: {
  titulo: string;
  children: ReactNode;
  confirmar: string;
  ocupado?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <div role="alertdialog" aria-label={titulo} className="border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4">
      <p className="font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-primary)]">{titulo}</p>
      <div className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">{children}</div>
      <div className="mt-4 flex flex-wrap gap-2">
        <B2BButton className={BOTON} onClick={onConfirmar} disabled={ocupado}>
          {ocupado ? "Procesando…" : confirmar}
        </B2BButton>
        <B2BButton variant="outline" className={BOTON} onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </B2BButton>
      </div>
    </div>
  );
}
