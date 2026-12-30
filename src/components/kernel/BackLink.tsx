"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/**
 * Botón "Volver" del panel. Es el mismo que dibuja el retorno global
 * (`GlobalBreadcrumbs`) y el de la ficha de una obra, para que en todas las
 * pantallas se vea y se ubique igual. Alto mínimo de 44 px con el dedo, 32 px con mouse.
 */
export function BackLink({
  href,
  label = "Volver",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      data-volver
      className="-ml-3 inline-flex min-h-8 pointer-coarse:min-h-11 max-w-full items-center gap-2 border border-transparent px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:border-[var(--text-primary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
    >
      <ChevronLeft size={14} className="shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </Link>
  );
}
