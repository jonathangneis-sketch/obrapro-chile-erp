"use client";

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { HREF_PLANES } from "@/config/navegacion";

/**
 * Estado único de una función IA que el plan de la organización no incluye.
 * Repetir este bloque en dos pantallas con textos distintos hacía que el
 * usuario viera dos productos diferentes para el mismo límite comercial.
 */
export function PanelBloqueoPlan({
  titulo,
  descripcion,
  planActual,
}: {
  titulo: string;
  descripcion: string;
  planActual: string;
}) {
  return (
    <B2BPanel relleno="amplio"
      marcas
     
      role="region"
      aria-label="Plan requerido"
    >
      <div className="flex items-start gap-4">
        <Lock
          size={20}
          className="mt-2 shrink-0 text-[var(--primary)]"
          aria-hidden
        />
        <div className="min-w-0">
          <p className="font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
            Función del plan Constructora
          </p>
          <h2 className="mt-2 font-display text-titulo font-semibold text-[var(--text-primary)]">
            {titulo}
          </h2>
          <p className="mt-2 max-w-xl text-cuerpo leading-relaxed text-[var(--text-secondary)]">
            {descripcion} Tu organización está en el plan {planActual}. Los
            demás módulos siguen disponibles.
          </p>
          <Link
            href={HREF_PLANES}
            className="mt-4 inline-flex min-h-11 items-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            Ver planes en Facturación
            <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      </div>
    </B2BPanel>
  );
}
