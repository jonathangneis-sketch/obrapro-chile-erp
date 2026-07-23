"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/**
 * BackLink — control de retorno estándar del ERP.
 * Estilo unificado (mismo que el breadcrumb de Ingeniería) para que la
 * navegación "volver" se vea y se comporte igual en todo el sistema.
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
      className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors w-fit"
      style={{
        fontSize: "11px",
        fontWeight: 800,
        textTransform: "uppercase",
        letterSpacing: "0.1em",
      }}
    >
      <ChevronLeft size={14} strokeWidth={2.5} />
      {label}
    </Link>
  );
}
