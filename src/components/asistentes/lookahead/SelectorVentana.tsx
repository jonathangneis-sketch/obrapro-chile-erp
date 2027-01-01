"use client";

import { SEMANAS_MAX, SEMANAS_MIN } from "@/lib/domain/asistentes/lookahead/tipos";
import { etiquetaClase } from "./estilos";

const OPCIONES = Array.from({ length: SEMANAS_MAX - SEMANAS_MIN + 1 }, (_, i) => SEMANAS_MIN + i);

/** Ventana del lookahead: de 3 a 6 semanas. */
export function SelectorVentana({ valor, onCambio, deshabilitado }: { valor: number; onCambio: (n: number) => void; deshabilitado?: boolean }) {
  return (
    <fieldset className="min-w-0" disabled={deshabilitado}>
      <legend className={etiquetaClase}>Ventana de planificación</legend>
      <div role="radiogroup" aria-label="Semanas de la ventana" className="inline-grid grid-cols-2 @sm:grid-cols-4 border border-[var(--text-primary)] bg-[var(--bg-surface)]">
        {OPCIONES.map((n) => {
          const activa = n === valor;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => onCambio(n)}
              className={`min-h-11 min-w-11 px-4 font-mono text-caption font-bold uppercase tracking-widest transition-colors ${
                activa ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              {n} sem.
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
