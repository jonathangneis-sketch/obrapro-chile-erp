"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  ChevronDown,
  LogOut,
  User,
  Plus,
  Check,
  Loader2,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import type { Organizacion } from "@/types/organizacion";
import CrearEmpresaModal from "@/components/kernel/CrearEmpresaModal";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Color determinístico basado en el ID del workspace */
function colorDeOrg(id: string): string {
  const colores = [
    "#2D6BE4",
    "#7C3AED",
    "#0891B2",
    "#059669",
    "#D97706",
    "#DC2626",
    "#DB2777",
    "#4F46E5",
  ];
  let hash = 0;
  for (let i = 0; i < id.length; i++)
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return colores[Math.abs(hash) % colores.length];
}

/** Iniciales del nombre del workspace (máx 2 letras) */
function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  if (partes.length >= 2) return (partes[0][0] + partes[1][0]).toUpperCase();
  return nombre.slice(0, 2).toUpperCase();
}

// ── Sub-componentes ───────────────────────────────────────────────────────────

interface WorkspaceAvatarProps {
  org: Organizacion;
  size?: number;
  fontSize?: number;
}

function WorkspaceAvatar({
  org,
  size = 28,
  fontSize = 11,
}: WorkspaceAvatarProps) {
  const color = colorDeOrg(org.id);
  const icon =
    org.tipo === "personal" ? (
      <User size={size * 0.5} color="#fff" strokeWidth={2.5} />
    ) : (
      <span
        style={{
          fontSize,
          fontWeight: 800,
          color: "#fff",
          letterSpacing: "-0.02em",
        }}
      >
        {iniciales(org.nombre)}
      </span>
    );

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: `linear-gradient(140deg, ${color}dd, ${color})`,
        boxShadow: `0 2px 6px ${color}44`,
      }}
      className="flex items-center justify-center flex-shrink-0"
    >
      {icon}
    </div>
  );
}

interface WorkspaceItemProps {
  org: Organizacion;
  activo: boolean;
  cargando: boolean;
  onClick: () => void;
}

function WorkspaceItem({ org, activo, cargando, onClick }: WorkspaceItemProps) {
  return (
    <button
      onClick={onClick}
      disabled={cargando}
      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border-none text-left transition-colors duration-200 ${
        cargando ? "cursor-not-allowed" : "cursor-pointer"
      } ${activo ? "bg-[var(--accent)]/10" : "hover:bg-[var(--bg-surface)]/5 bg-transparent"}`}
    >
      <WorkspaceAvatar org={org} />
      <div className="flex-1 overflow-hidden">
        <div
          className={`text-[12.5px] truncate ${activo ? "font-bold text-[var(--accent)]" : "font-semibold text-[var(--text-secondary)]"}`}
        >
          {org.nombre}
        </div>
        <div className="text-[10px] text-[var(--text-secondary)] font-medium flex items-center gap-1.5 mt-0.5">
          {org.tipo === "personal" ? (
            <span className="bg-[var(--accent)]/20 text-[var(--accent)] px-1.5 py-[1px] rounded-[4px] text-[9px] font-bold">
              PERSONAL
            </span>
          ) : (
            <span className="bg-purple-500/20 text-purple-400 px-1.5 py-[1px] rounded-[4px] text-[9px] font-bold">
              EMPRESA
            </span>
          )}
          {org.rut && <span className="text-[var(--text-secondary)]">{org.rut}</span>}
        </div>
      </div>
      {activo && (
        <Check size={14} className="text-[var(--accent)]" strokeWidth={2.5} />
      )}
    </button>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function WorkspaceSwitcher() {
  const { user, signOut } = useAuth();
  const {
    workspaces,
    workspaceActivo,
    cargando,
    switchWorkspace,
    crearEmpresa,
  } = useWorkspace();
  const [abierto, setAbierto] = useState(false);
  const [modalEmpresa, setModalEmpresa] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Cerrar al hacer click afuera
  useEffect(() => {
    if (!abierto) return;
    const handler = (e: MouseEvent) => {
      if (!dropdownRef.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [abierto]);

  // Cerrar con Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleSwitch = useCallback(
    async (orgId: string) => {
      setAbierto(false);
      await switchWorkspace(orgId);
    },
    [switchWorkspace],
  );

  const handleCrearEmpresa = useCallback(
    async (datos: Parameters<typeof crearEmpresa>[0]) => {
      setModalEmpresa(false);
      await crearEmpresa(datos);
    },
    [crearEmpresa],
  );

  const nombreUsuario =
    user?.displayName || (user?.isAnonymous ? "Invitado" : "Usuario");
  const emailUsuario = user?.email || "Modo Demo";

  return (
    <>
      <div ref={dropdownRef} style={{ position: "relative" }}>
        {/* ── Trigger ──────────────────────────────────────────────────────── */}
        <button
          id="workspace-switcher-btn"
          onClick={() => setAbierto((p) => !p)}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl cursor-pointer text-left transition-all duration-200 border ${
            abierto
              ? "bg-[var(--bg-surface)]/10 border-white/10"
              : "bg-transparent border-transparent hover:bg-[var(--bg-surface)]/5"
          }`}
        >
          {/* Avatar del workspace activo */}
          {workspaceActivo ? (
            <WorkspaceAvatar org={workspaceActivo} size={30} fontSize={12} />
          ) : (
            <div className="w-[30px] h-[30px] rounded-[9px] bg-[var(--bg-surface)]/10 flex items-center justify-center flex-shrink-0">
              <User size={15} className="text-[var(--text-muted)]" />
            </div>
          )}

          {/* Nombre + rol */}
          <div className="flex-1 overflow-hidden">
            <div className="text-[12px] font-bold text-[var(--text-secondary)] truncate">
              {workspaceActivo?.nombre ?? nombreUsuario}
            </div>
            <div className="text-[10px] text-[var(--text-secondary)] truncate">
              {emailUsuario}
            </div>
          </div>

          {/* Chevron + loader */}
          {cargando ? (
            <Loader2
              size={14}
              className="text-[var(--text-secondary)] animate-spin flex-shrink-0"
            />
          ) : (
            <ChevronDown
              size={14}
              className={`text-[var(--text-secondary)] flex-shrink-0 transition-transform duration-200 ${abierto ? "rotate-180" : "rotate-0"}`}
            />
          )}
        </button>

        {/* ── Dropdown ─────────────────────────────────────────────────────── */}
        {abierto && (
          <div
            id="workspace-dropdown"
            className="absolute left-0 right-0 z-[100] bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
            style={{
              bottom: "calc(100% + 8px)",
              animation: "slideUpDropdown 0.15s cubic-bezier(0.34,1.2,0.64,1)",
            }}
          >
            {/* Cabecera */}
            <div className="px-3 py-2.5 border-b border-white/5">
              <div className="text-[9px] font-extrabold text-[var(--text-secondary)] uppercase tracking-[0.12em]">
                Mis espacios de trabajo
              </div>
            </div>

            {/* Lista de workspaces */}
            <div className="p-1.5 max-h-[260px] overflow-y-auto scrollbar-none">
              {workspaces.map((org) => (
                <WorkspaceItem
                  key={org.id}
                  org={org}
                  activo={org.id === workspaceActivo?.id}
                  cargando={cargando}
                  onClick={() => {
                    if (org.id !== workspaceActivo?.id)
                      void handleSwitch(org.id);
                    else setAbierto(false);
                  }}
                />
              ))}
            </div>

            {/* Acciones */}
            <div className="p-1.5 border-t border-white/5">
              {/* Crear empresa */}
              <button
                id="btn-crear-empresa"
                onClick={() => {
                  setAbierto(false);
                  setModalEmpresa(true);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] border border-dashed border-white/20 bg-transparent text-[var(--text-muted)] text-[12px] font-semibold transition-all duration-200 mb-0.5 hover:bg-[var(--bg-surface)]/5 hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
              >
                <Plus size={14} />
                <span>Crear workspace de empresa</span>
              </button>

              {/* Mi cuenta — perfil personal (tema, seguridad, datos de la
                  cuenta). Antes esta página no tenía ningún link desde la
                  UI: solo era alcanzable escribiendo la URL a mano. */}
              <Link
                href="/dashboard/perfil"
                onClick={() => setAbierto(false)}
                className="block group"
              >
                <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] text-[var(--text-muted)] text-[11.5px] font-medium cursor-pointer transition-all duration-200 hover:bg-[var(--bg-surface)]/5 hover:text-[var(--text-secondary)]">
                  <User size={13} />
                  <span>Mi cuenta</span>
                </div>
              </Link>

              {/* Configuración del workspace activo */}
              {workspaceActivo?.tipo === "empresa" && (
                <Link
                  href="/dashboard/empresa/perfil"
                  onClick={() => setAbierto(false)}
                  className="block group"
                >
                  <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] text-[var(--text-muted)] text-[11.5px] font-medium cursor-pointer transition-all duration-200 hover:bg-[var(--bg-surface)]/5 hover:text-[var(--text-secondary)]">
                    <Settings size={13} />
                    <span>Configurar empresa</span>
                  </div>
                </Link>
              )}

              {/* Divider */}
              <div className="border-t border-white/5 my-1" />

              {/* Cerrar sesión */}
              <button
                id="btn-cerrar-sesion"
                onClick={() => {
                  setAbierto(false);
                  void signOut();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[9px] border-none bg-transparent text-[var(--text-muted)] text-[11.5px] font-medium transition-all duration-200 hover:bg-red-500/10 hover:text-red-400"
              >
                <LogOut size={13} />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal para crear empresa */}
      <CrearEmpresaModal
        open={modalEmpresa}
        onClose={() => setModalEmpresa(false)}
        onCreate={handleCrearEmpresa}
      />

      <style>{`
        @keyframes slideUpDropdown {
          from { opacity: 0; transform: translateY(8px) scale(0.98) }
          to   { opacity: 1; transform: translateY(0) scale(1) }
        }
        @keyframes spin { to { transform: rotate(360deg) } }
      `}</style>
    </>
  );
}
