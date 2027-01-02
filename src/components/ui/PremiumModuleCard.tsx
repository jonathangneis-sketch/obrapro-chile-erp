"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Grupo de accesos de un hub (Finanzas, Abastecimiento, Configuración, Empresa,
 * Proyectos, Activos, Perfil).
 *
 * Estilo sereno (30-dic-2026), el mismo lenguaje que `MapaAccesos`: el nombre
 * del grupo va arriba en gris, y debajo una tarjeta blanca con una fila por
 * acceso separadas por líneas finas, como los ajustes de un teléfono. La
 * etiqueta (`badge`) ya no es una cápsula en mayúsculas: se lee como una línea
 * corta bajo el nombre que dice de qué trata. Menos ruido, misma información.
 * En el celular va solo el nombre (1-ene-2027): la pista aparece desde tablet.
 */
export interface ModuleLinkItem {
  icon?: React.ReactNode;
  label: string;
  href?: string;
  /** Pista corta de qué trata el acceso; se muestra bajo el nombre. */
  badge?: string;
  onClick?: () => void;
  disabled?: boolean;
  disabledReason?: string;
}

export interface PremiumModuleCardProps {
  title: string;
  icon?: React.ReactNode;
  /** Se conserva por compatibilidad; el diseño es uno solo. */
  themeColor?: string;
  links: ModuleLinkItem[];
}

const CLASE_FILA =
  "group/link flex min-h-13 items-center gap-4 px-4 py-2 text-[var(--text-primary)] transition-colors duration-200 @lg:min-h-14 @lg:py-4";

function Contenido({ link }: { link: ModuleLinkItem }) {
  return (
    <>
      {link.icon && <span className="flex w-5 shrink-0 justify-center text-[var(--text-secondary)]">{link.icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-cuerpo font-medium leading-snug" title={link.label}>
          {link.label}
        </span>
        {link.badge && (
          <span className="mt-2 hidden truncate text-caption leading-snug text-[var(--text-muted)] @lg:block">{link.badge}</span>
        )}
      </span>
    </>
  );
}

export function PremiumModuleCard({ title, links }: PremiumModuleCardProps) {
  // Una tarjeta sin enlaces (p. ej. todos ocultos por rol) no se dibuja vacía.
  if (links.length === 0) return null;
  return (
    <section className="flex h-full flex-col" aria-label={title}>
      <h2 className="mb-2 px-1 text-caption font-semibold text-[var(--text-muted)]">{title}</h2>
      <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl bg-[var(--bg-surface)] shadow-card">
        {links.map((link, i) => {
          if (link.disabled) {
            return (
              <li key={i}>
                <div
                  title={link.disabledReason ?? "Todavía no disponible"}
                  aria-disabled="true"
                  className={cn(CLASE_FILA, "cursor-not-allowed opacity-60")}
                >
                  <Contenido link={link} />
                </div>
              </li>
            );
          }
          const flecha = (
            <ChevronRight size={16} strokeWidth={2} aria-hidden className="shrink-0 text-[var(--text-muted)] transition-transform group-hover/link:translate-x-0.5" />
          );
          if (link.href && !link.onClick) {
            return (
              <li key={i}>
                <Link href={link.href} className={cn(CLASE_FILA, "hover:bg-[var(--bg-subtle)]")}>
                  <Contenido link={link} />
                  {flecha}
                </Link>
              </li>
            );
          }
          return (
            <li key={i}>
              <button
                type="button"
                onClick={link.onClick}
                className={cn(CLASE_FILA, "w-full text-left hover:bg-[var(--bg-subtle)]")}
              >
                <Contenido link={link} />
                {flecha}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
