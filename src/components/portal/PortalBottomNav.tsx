"use client";

/**
 * Barra inferior del celular: Inicio · Asistencia · Pagos · Documentos · Más.
 * El botón activo lleva `aria-current`, una raya naranja arriba y texto de tinta
 * (el naranja solo marca, no se usa como color de texto: no alcanza contraste).
 */

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePortalSession } from "@/hooks/usePortalSession";
import { BARRA_INFERIOR_PORTAL, botonBarraActivo } from "@/lib/portal/accesos";
import { ICONO_ACCESO } from "@/components/portal/inicio/iconos";

export function PortalBottomNav() {
  const pathname = usePathname();
  const { user } = usePortalSession();

  const esPublica =
    pathname === "/portal/login" || pathname?.startsWith("/portal/verificar");
  // El cambio de contraseña es un paso obligatorio: sin barra inferior.
  const esCambioClave = pathname === "/portal/cambiar-clave";

  if (esPublica || esCambioClave || !user) return null;

  return (
    <div className="portal-safe-bottom fixed bottom-0 left-0 right-0 z-[60] border-t border-[var(--pt-border)] bg-[var(--pt-surface)] lg:hidden">
      <nav
        aria-label="Navegación principal"
        className="flex h-16 items-stretch"
      >
        {BARRA_INFERIOR_PORTAL.map((item) => {
          const activo = botonBarraActivo(pathname, item);
          const Icono = ICONO_ACCESO[item.clave];
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={activo ? "page" : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pt-accent)] ${
                activo
                  ? "bg-[var(--pt-elevated)] text-[var(--pt-text)]"
                  : "text-[var(--pt-text-muted)]"
              }`}
            >
              {activo && (
                <span
                  aria-hidden
                  className="absolute inset-x-3 top-0 h-[3px] bg-[var(--pt-accent)]"
                />
              )}
              <Icono size={23} strokeWidth={activo ? 2.25 : 1.75} aria-hidden />
              <span
                className={`max-w-full truncate px-0.5 text-[12px] leading-none ${activo ? "font-bold" : "font-medium"}`}
              >
                {item.etiqueta}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
