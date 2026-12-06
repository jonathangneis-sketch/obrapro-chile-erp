"use client";

/**
 * Grilla de accesos del inicio: un cuadro con borde por página del portal,
 * ícono monocromo y nombre corto. El globo naranjo avisa cuántos pendientes hay.
 */

import React from "react";
import Link from "next/link";
import { ACCESOS_PORTAL, type ClaveAcceso } from "@/lib/portal/accesos";
import { ICONO_ACCESO } from "@/components/portal/inicio/iconos";

export function AccesosInicio({ globos }: { globos: Partial<Record<ClaveAcceso, number>> }) {
  return (
    <ul className="grid grid-cols-2 min-[420px]:grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {ACCESOS_PORTAL.map((a) => {
        const Icono = ICONO_ACCESO[a.clave];
        const n = globos[a.clave] ?? 0;
        return (
          <li key={a.clave} className="min-w-0">
            <Link
              href={a.href}
              aria-label={n > 0 ? `${a.titulo}: ${n} pendiente${n > 1 ? "s" : ""}` : a.titulo}
              className="relative flex min-h-24 w-full flex-col items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1 py-3 text-center transition-colors hover:bg-[var(--pt-elevated)] active:bg-[var(--pt-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]"
            >
              <Icono size={24} strokeWidth={1.5} className="text-[var(--pt-text)]" aria-hidden />
              <span className="line-clamp-2 w-full break-words text-[13px] font-semibold leading-tight text-[var(--pt-text)]">
                {a.etiqueta}
              </span>
              {n > 0 && (
                <span
                  aria-hidden
                  className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center bg-[var(--pt-accent)] px-1.5 font-mono text-[12px] font-bold text-[var(--pt-text)]"
                >
                  {n > 99 ? "99+" : n}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
