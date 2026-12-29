"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { HREF_PLANES } from "@/config/navegacion";

/**
 * Aviso de que se llegó a un tope del plan, ANTES de llenar un formulario.
 * No bloquea: el servidor es quien decide al guardar.
 */
export function AvisoLimitePlan({ mensaje }: { mensaje: string }) {
  return (
    <div
      role="status"
      data-testid="aviso-limite-plan"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3"
    >
      <p className="flex min-w-0 flex-1 basis-56 items-start gap-2 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
        <Lock size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden />
        {mensaje}
      </p>
      <Link
        href={HREF_PLANES}
        className="inline-flex min-h-10 shrink-0 items-center border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 text-[12px] font-bold text-[var(--bg-surface)] hover:opacity-90"
      >
        Ver planes
      </Link>
    </div>
  );
}
