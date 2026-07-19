"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Estado vacío honesto para módulos anunciados pero aún no implementados.
 * Un solo template para todo el sistema — tokens del DS, cero colores
 * estáticos de Tailwind (regla de CLAUDE.md).
 */
export function ModuloEnConstruccion({
  kicker = "Próximamente",
  titulo,
  tituloAccent,
  descripcion,
  accent,
  icon: Icon,
  backHref = "/dashboard/proyectos",
  backLabel = "Volver al Hub",
}: {
  kicker?: string;
  titulo: string;
  tituloAccent: string;
  descripcion: string;
  /** Color de acento en hex (chip del icono, punto del kicker, palabra acentuada). */
  accent: string;
  icon: React.ElementType;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      <div className="relative z-10 mb-8">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm font-semibold transition-colors mb-6"
          style={{ color: "var(--text-muted)" }}
        >
          <ArrowLeft size={16} /> {backLabel}
        </Link>
        <div className="flex items-center gap-3">
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: accent,
              boxShadow: `0 0 10px ${accent}CC`,
            }}
          />
          <span
            className="text-xs font-bold uppercase tracking-[0.2em]"
            style={{ color: "var(--text-muted)" }}
          >
            {kicker}
          </span>
        </div>
        <h1
          className="text-4xl md:text-6xl font-black tracking-tighter leading-none mt-4"
          style={{ color: "var(--text-primary)" }}
        >
          {titulo}{" "}
          <span
            className="italic font-serif font-normal"
            style={{ color: accent }}
          >
            {tituloAccent}
          </span>
        </h1>
      </div>

      <div
        className="relative z-10 flex flex-col items-center justify-center p-16 rounded-[2rem] backdrop-blur-xl mt-12 text-center"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div
          className="w-20 h-20 rounded-3xl flex items-center justify-center mb-6"
          style={{
            background: `${accent}14`,
            border: `1px solid ${accent}30`,
            color: accent,
          }}
        >
          <Icon size={40} />
        </div>
        <h2
          className="text-2xl font-bold mb-4"
          style={{ color: "var(--text-primary)" }}
        >
          Módulo en Construcción
        </h2>
        <p
          className="max-w-md mx-auto leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {descripcion}
        </p>
      </div>
    </div>
  );
}
