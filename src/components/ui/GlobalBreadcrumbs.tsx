"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import React from "react";

export function GlobalBreadcrumbs() {
  const pathname = usePathname();

  // No mostrar en la raíz del dashboard
  if (!pathname || pathname === "/dashboard") return null;

  // No mostrar dentro de proyectos específicos, ya que ProjectLayout gestiona su propio espacio
  if (pathname.match(/^\/dashboard\/proyectos\/[a-zA-Z0-9_-]+/)) return null;

  const paths = pathname.split("/").filter(Boolean);

  // Vuelve al padre
  const parentHref = "/" + paths.slice(0, paths.length - 1).join("/");

  return (
    <div className="w-full max-w-7xl mx-auto px-6 pt-6 pb-2">
      <Link 
        href={parentHref} 
        className="inline-flex items-center gap-2 px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)] transition-colors border border-transparent hover:border-[var(--text-primary)]"
      >
        <ChevronLeft size={14} /> VOLVER
      </Link>
    </div>
  );
}
