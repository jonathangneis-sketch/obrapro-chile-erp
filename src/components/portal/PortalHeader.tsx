"use client";

/**
 * Menú lateral del Portal del Trabajador (solo en `lg`; en celular manda la
 * barra inferior). Misma identidad que el panel ERP: logo con punto naranjo,
 * raya de 2 px en la entrada activa, sin sombras ni fondos de color.
 * Las entradas salen de `lib/portal/accesos.ts`, la misma lista que usa «Más».
 */

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Boton } from "@/components/portal/ui";
import { ICONO_ACCESO } from "@/components/portal/inicio/iconos";
import {
  ACCESOS_PORTAL,
  GRUPOS_ACCESO,
  accesoActivo,
} from "@/lib/portal/accesos";

function EntradaMenu({
  href,
  titulo,
  clave,
  activo,
}: {
  href: string;
  titulo: string;
  clave: keyof typeof ICONO_ACCESO;
  activo: boolean;
}) {
  const Icono = ICONO_ACCESO[clave];
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`relative flex min-h-11 items-center gap-3 px-4 text-[14px] transition-colors hover:bg-[var(--pt-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pt-accent)] ${
        activo
          ? "bg-[var(--pt-elevated)] font-semibold text-[var(--pt-text)]"
          : "text-[var(--pt-text-soft)]"
      }`}
    >
      {activo && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-[2px] bg-[var(--pt-accent)]"
        />
      )}
      <Icono
        size={18}
        strokeWidth={activo ? 2 : 1.5}
        className={
          activo ? "text-[var(--pt-text)]" : "text-[var(--pt-text-muted)]"
        }
        aria-hidden
      />
      <span className="min-w-0 flex-1 truncate">{titulo}</span>
    </Link>
  );
}

export function PortalHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, salir } = usePortalSession();

  const esPublica =
    pathname === "/portal/login" || pathname.startsWith("/portal/verificar");

  // En el cambio de contraseña no se muestra el menú: es un paso obligatorio y
  // las otras pantallas están bloqueadas hasta que termine.
  if (pathname === "/portal/login" || pathname === "/portal/cambiar-clave")
    return null;

  const handleSalir = async () => {
    await salir();
    router.replace("/portal/login");
  };

  const conSesion = Boolean(user) && !esPublica;

  return (
    <aside
      aria-label="Menú del portal"
      className="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col border-r border-[var(--pt-border)] bg-[var(--pt-surface)] lg:flex"
    >
      {/* Marca */}
      <div className="flex h-20 shrink-0 items-center justify-between border-b border-[var(--pt-border)] px-5">
        <Link
          href={conSesion ? "/portal" : "/portal/login"}
          aria-label="ObraPro — Inicio del portal"
          className="flex min-h-11 items-center gap-2 text-[var(--pt-text)]"
        >
          <ObraProLogo variante="logotipo" alto={26} />
          <span aria-hidden className="h-2 w-2 bg-[var(--pt-accent)]" />
        </Link>
        <ThemeToggle size="sm" />
      </div>

      {conSesion && (
        <nav
          aria-label="Secciones del portal"
          className="flex-1 overflow-y-auto py-4"
        >
          <EntradaMenu
            href="/portal"
            titulo="Inicio"
            clave="inicio"
            activo={accesoActivo(pathname, "/portal")}
          />

          {GRUPOS_ACCESO.map((g) => {
            const items = ACCESOS_PORTAL.filter((a) => a.grupo === g.grupo);
            if (items.length === 0) return null;
            return (
              <div key={g.grupo} className="mt-5">
                <p className="mb-1 px-4 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--pt-text-muted)]">
                  {g.titulo}
                </p>
                {items.map((a) => (
                  <EntradaMenu
                    key={a.href}
                    href={a.href}
                    titulo={a.titulo}
                    clave={a.clave}
                    activo={accesoActivo(pathname, a.href)}
                  />
                ))}
              </div>
            );
          })}
        </nav>
      )}

      {conSesion && (
        <div className="shrink-0 border-t border-[var(--pt-border)] p-4">
          <p className="truncate text-[14px] font-semibold text-[var(--pt-text)]">
            {user?.displayName || "Trabajador"}
          </p>
          <p className="mb-3 text-[13px] text-[var(--pt-text-muted)]">
            Sesión iniciada
          </p>
          <Boton
            variante="secundario"
            completo
            icono={LogOut}
            onClick={() => void handleSalir()}
          >
            Cerrar sesión
          </Boton>
        </div>
      )}
    </aside>
  );
}
