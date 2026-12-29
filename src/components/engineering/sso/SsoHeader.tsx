"use client";

/**
 * Cabecera y pestañas del módulo SSO. Extraída de
 * `proyectos/[id]/sso/page.tsx` para que la página quede bajo 400 líneas y
 * use el encabezado canónico de ObraPro.
 */

import Link from "next/link";
import type { ElementType } from "react";
import {
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ClipboardList,
  FileText,
  ListChecks,
  Megaphone,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { B2BButton } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

export type SSOTab =
  | "dashboard"
  | "checklist"
  | "charlas"
  | "iper"
  | "accidentes"
  | "memoria";

const TABS: {
  id: SSOTab;
  label: string;
  icon: ElementType;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "checklist", label: "Checklist diario", icon: ListChecks },
  { id: "charlas", label: "Charlas y AST", icon: Megaphone },
  { id: "iper", label: "Matriz IPER", icon: ClipboardList },
  { id: "accidentes", label: "Accidentes", icon: TriangleAlert },
  { id: "memoria", label: "Memoria SSO", icon: FileText },
];

interface SsoHeaderProps {
  proyectoId: string;
  activeTab: SSOTab;
  onChange: (tab: SSOTab) => void;
  fatal: boolean;
}

export default function SsoHeader({
  proyectoId,
  activeTab,
  onChange,
  fatal,
}: SsoHeaderProps) {
  return (
    <div className="px-4 pt-4 sm:px-6">
      <Link
        href={`/dashboard/proyectos/${proyectoId}`}
        prefetch={false}
        className="inline-flex min-h-10 items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <ChevronLeft size={14} aria-hidden />
        Proyecto
      </Link>

      <div className="mt-3">
        <EncabezadoPagina
          icono={ShieldAlert}
          seccion="SSO · Prevención de riesgos"
          titulo="Seguridad y salud ocupacional"
          descripcion="Ley 16.744 · DS 44 · DS 594 · DS 76 (subcontratación)"
          acciones={
            fatal ? (
              <div
                role="alert"
                className="flex items-center gap-2 border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-3 py-2 text-[11px] font-bold text-[var(--status-error)]"
              >
                <AlertTriangle size={13} aria-hidden />
                Accidente fatal registrado — activar protocolo de notificación
                e investigación
              </div>
            ) : undefined
          }
        />
      </div>

      <nav
        className="mb-6 flex overflow-x-auto border-b border-[var(--border-default)]"
        role="tablist"
        aria-label="Secciones del módulo SSO"
      >
        {TABS.map((tab) => {
          const activo = activeTab === tab.id;
          return (
            <B2BButton
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activo}
              variant="ghost"
              tamano="sm"
              icon={tab.icon}
              onClick={() => onChange(tab.id)}
              className={[
                "shrink-0 whitespace-nowrap border-0 border-b-2",
                activo
                  ? "border-b-[var(--primary)] text-[var(--primary)]"
                  : "border-b-transparent text-[var(--text-secondary)]",
              ].join(" ")}
            >
              {tab.label}
            </B2BButton>
          );
        })}
      </nav>
    </div>
  );
}
