"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock, FileText, Home, User as UserIcon, Wallet } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { BARRA_INFERIOR_PORTAL } from "@/lib/portal/accesos";

const ICONOS = {
  inicio: Home,
  asistencia: Clock,
  liquidaciones: Wallet,
  documentos: FileText,
  perfil: UserIcon,
} as const;

export function PortalBottomNav() {
  const pathname = usePathname();
  const { user } = usePortalSession();

  const esPublica = pathname === "/portal/login" || pathname?.startsWith("/portal/verificar");

  if (esPublica || !user) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[var(--pt-surface)] border-t border-[var(--pt-border)] portal-safe-bottom z-[60] lg:hidden">
      <nav aria-label="Navegación principal" className="flex items-stretch justify-around h-[64px] px-1">
        {BARRA_INFERIOR_PORTAL.map((item) => {
          // "/portal" solo está activo en el inicio; el resto, también en sus subrutas.
          const activo = item.href === "/portal" ? pathname === "/portal" : pathname === item.href || pathname?.startsWith(item.href + "/");
          const Icon = ICONOS[item.clave as keyof typeof ICONOS];
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={activo ? "page" : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 transition-colors ${
                activo ? "text-[var(--pt-accent)]" : "text-[var(--pt-text-muted)]"
              }`}
            >
              {activo && <span className="absolute top-0 h-[3px] w-10 bg-[var(--pt-accent)]" />}
              <Icon size={24} strokeWidth={activo ? 2.25 : 1.75} />
              <span className={`max-w-full truncate px-0.5 text-[11px] leading-none ${activo ? "font-bold" : "font-medium"}`}>
                {item.etiqueta}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
