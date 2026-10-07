"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { resolverVolver } from "@/lib/navegacion/volver";

/**
 * Botón "Volver" global del panel. La decisión (a dónde apunta y cuándo se
 * oculta) vive en `lib/navegacion/volver.ts`, que tiene pruebas.
 */
export function GlobalBreadcrumbs() {
  const pathname = usePathname();
  const destino = resolverVolver(pathname);
  if (!destino) return null;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-6 pt-4 md:pt-6 pb-2">
      <Link
        href={destino.href}
        className="inline-flex min-h-11 items-center gap-2 px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)] transition-colors border border-transparent hover:border-[var(--text-primary)]"
      >
        <ChevronLeft size={14} className="shrink-0" /> {destino.label}
      </Link>
    </div>
  );
}
