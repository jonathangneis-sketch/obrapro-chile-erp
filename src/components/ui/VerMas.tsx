"use client";

import { useId, useState, type ReactNode } from "react";
import { AlertTriangle, ChevronDown } from "lucide-react";

/**
 * Lo secundario de una pantalla, plegado en el celular.
 *
 * En pantallas de hasta 767 px el contenido queda detrás de un botón
 * «Ver más: …» y se abre al tocarlo; en tablet y PC se ve siempre, sin botón.
 * No borra nada: solo deja a la vista lo que se usa para operar.
 */
export function VerMas({
  titulo,
  children,
  tono = "neutro",
}: {
  titulo: string;
  children: ReactNode;
  /** «aviso»: el botón lleva el tono de advertencia (avisos legales plegados). */
  tono?: "neutro" | "aviso";
}) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  return (
    <div data-ver-mas>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((v) => !v)}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl px-4 py-2 text-left text-cuerpo font-medium text-[var(--text-primary)] @3xl/main:hidden ${
          tono === "aviso"
            ? "bg-[color-mix(in_srgb,var(--status-warning)_14%,transparent)]"
            : "bg-[var(--bg-relleno)]"
        }`}
      >
        {tono === "aviso" && (
          <AlertTriangle aria-hidden className="h-4 w-4 shrink-0 text-[var(--status-warning)]" strokeWidth={1.75} />
        )}
        <span className="min-w-0 flex-1 truncate">
          {abierto ? "Ver menos" : "Ver más"}: {titulo}
        </span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${abierto ? "rotate-180" : ""}`}
          strokeWidth={1.75}
        />
      </button>
      <div id={id} className={`${abierto ? "mt-4 block" : "hidden"} @3xl/main:mt-0 @3xl/main:block`}>
        {children}
      </div>
    </div>
  );
}
