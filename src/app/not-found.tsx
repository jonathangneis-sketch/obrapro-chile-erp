import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { B2BPanel } from "@/components/b2b";

/**
 * 404 a nivel de toda la app. Antes de existir, cualquier URL inválida (enlace
 * roto, error de tipeo, marcador viejo) mostraba la página genérica de Next.js.
 * Misma pantalla y mismo lenguaje que el resto del panel: panel recto, tipografía
 * de marca y una sola salida clara.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-base)] p-4 text-[var(--text-primary)]">
      <B2BPanel marcas relleno="amplio" className="w-full max-w-[460px] text-center">
        <Compass aria-hidden size={28} className="mx-auto mb-4 text-[var(--primary)]" />
        <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          Error 404
        </p>
        <h1 className="mb-3 text-2xl">Esta página no existe</h1>
        <p className="mb-6 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          Revisa el enlace o vuelve al Centro de Operaciones.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex min-h-12 items-center justify-center gap-2 border border-[var(--text-primary)] px-6 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
        >
          Volver al inicio <ArrowRight size={14} aria-hidden />
        </Link>
      </B2BPanel>
    </div>
  );
}
