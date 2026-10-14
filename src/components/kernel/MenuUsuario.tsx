"use client";

/**
 * Menú de la persona que tiene la sesión abierta (pie del menú lateral).
 *
 * Es el ÚNICO lugar con perfil, tema y cierre de sesión: antes había dos
 * perfiles, dos selectores de tema y dos botones de cerrar sesión (menú y barra
 * superior), y el del menú mostraba un nombre escrito a mano. Los datos salen
 * de `useAuth` / `usePermissions`.
 */

import React, { useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ChevronsUpDown, LogOut, Palette } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { ROL_APLICACION_LABEL } from "@/lib/auth/rolesOrg";
import { ENLACES_USUARIO, puedeVer } from "@/config/navegacion";
import ThemeSelector from "@/components/kernel/ThemeSelector";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

function iniciales(texto: string): string {
  const partes = texto
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letras =
    partes.length > 1
      ? partes[0][0] + partes[1][0]
      : (partes[0] ?? "").slice(0, 2);
  return letras.toUpperCase() || "?";
}

const CLASE_FILA =
  "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]";

export default function MenuUsuario({
  onNavegar,
}: {
  /** Cierra el cajón móvil al elegir un destino. */
  onNavegar?: () => void;
}) {
  const { user, signOut } = useAuth();
  const { getRole, canAccess } = usePermissions();
  const [abierto, setAbierto] = useState(false);
  const [temaAbierto, setTemaAbierto] = useState(false);

  const nombre =
    user?.displayName || user?.email?.split("@")[0] || "Mi cuenta";
  const rol = getRole();
  const etiquetaRol =
    ROL_APLICACION_LABEL[rol as keyof typeof ROL_APLICACION_LABEL] ?? "Miembro";

  return (
    <>
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger
          className="sb-fila flex h-14 w-full items-center gap-3 px-4 text-left outline-none transition-colors hover:bg-[var(--bg-subtle)] focus-visible:bg-[var(--bg-subtle)]"
          aria-label={`Menú de ${nombre}`}
          title={nombre}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden border border-[var(--border-default)] bg-[var(--bg-base)] text-[11px] font-semibold text-[var(--text-secondary)]">
            {user?.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoURL}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              iniciales(nombre)
            )}
          </span>
          <span className="sidebar-label min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-[var(--text-primary)]">
              {nombre}
            </span>
            <span className="block truncate text-[11px] text-[var(--text-muted)]">
              {etiquetaRol}
            </span>
          </span>
          <ChevronsUpDown
            size={14}
            strokeWidth={1.5}
            className="sidebar-label shrink-0 text-[var(--text-muted)]"
          />
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="start"
          sideOffset={6}
          className="w-64 gap-0 rounded-none bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] shadow-none ring-0"
          style={{ border: "1px solid var(--border-default)" }}
        >
          <div className="border-b border-[var(--border-subtle)] px-4 py-3">
            <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
              {nombre}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
              {user?.email || "Sesión de invitado"}
            </p>
          </div>
          <div className="py-1">
            {ENLACES_USUARIO.filter((e) => puedeVer(e, canAccess)).map((e) => {
              const Icono = e.icon;
              return (
                <Link
                  key={e.id}
                  href={e.href}
                  className={CLASE_FILA}
                  onClick={() => {
                    setAbierto(false);
                    onNavegar?.();
                  }}
                >
                  <Icono size={16} strokeWidth={1.5} className="shrink-0" />
                  {e.nombre}
                </Link>
              );
            })}
            <button
              type="button"
              className={CLASE_FILA}
              onClick={() => {
                setAbierto(false);
                setTemaAbierto(true);
              }}
            >
              <Palette size={16} strokeWidth={1.5} className="shrink-0" />
              Cambiar tema
            </button>
          </div>
          <div className="border-t border-[var(--border-subtle)] py-1">
            <button
              type="button"
              className={CLASE_FILA}
              onClick={() => void signOut()}
            >
              <LogOut size={16} strokeWidth={1.5} className="shrink-0" />
              Cerrar sesión
            </button>
          </div>
        </PopoverContent>
      </Popover>

      {/* El cajón tiene `transform`, que encierra a los hijos `fixed`: el
          selector de tema se monta en <body> para cubrir toda la ventana. */}
      {temaAbierto &&
        createPortal(
          <ThemeSelector
            isOpen={temaAbierto}
            onClose={() => setTemaAbierto(false)}
          />,
          document.body,
        )}
    </>
  );
}
