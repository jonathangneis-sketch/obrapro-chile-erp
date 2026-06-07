"use client";

import React, { useState } from "react";
import {
  User, Settings, LogOut, Shield, Clock,
  Key, Activity, Cpu, Mail, Palette, ChevronRight,
  RefreshCw, Check,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeId } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import Link from "next/link";

export default function PerfilPage() {
  const { user, signOut } = useAuth();
  const { themes, themeDefinition, setTheme, isDark } = useTheme();
  const [activeSection, setActiveSection] = useState<"cuenta" | "apariencia" | "seguridad">("cuenta");

  const nombre = user?.displayName || "Usuario";
  const email = user?.email || "sin correo";
  const inicial = nombre[0]?.toUpperCase() ?? "U";

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16 pt-2">

      {/* ── Header perfil ── */}
      <div className="card-enterprise p-6 flex items-center gap-5">
        {/* Avatar */}
        <div className="relative shrink-0">
          {user?.photoURL ? (
            <img src={user.photoURL} alt="Avatar" className="w-16 h-16 rounded-2xl object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-2xl font-bold"
              style={{ background: "var(--primary)" }}>
              {inicial}
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2"
            style={{ background: "var(--status-success)", borderColor: "var(--bg-surface)" }} />
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold truncate" style={{ color: "var(--text-primary)" }}>{nombre}</h1>
          <p className="text-sm flex items-center gap-1.5 mt-0.5" style={{ color: "var(--text-muted)" }}>
            <Mail size={12} /> {email}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium"
              style={{ background: "rgba(34,197,94,0.12)", color: "var(--status-success)", border: "1px solid rgba(34,197,94,0.20)" }}>
              Sesión activa
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium"
              style={{ background: "var(--bg-elevated)", color: "var(--text-muted)", border: "1px solid var(--border-subtle)" }}>
              ObraPro Chile
            </span>
          </div>
        </div>

        <button
          onClick={signOut}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border transition-colors text-sm font-medium shrink-0"
          style={{ borderColor: "rgba(239,68,68,0.20)", background: "rgba(239,68,68,0.08)", color: "var(--status-error)" }}
        >
          <LogOut size={14} /> Salir
        </button>
      </div>

      {/* ── Tabs navegación ── */}
      <div className="flex gap-1 p-1 rounded-xl border"
        style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
        {([
          { id: "cuenta",      label: "Cuenta",      icon: User    },
          { id: "apariencia",  label: "Apariencia",   icon: Palette },
          { id: "seguridad",   label: "Seguridad",    icon: Shield  },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id)}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all"
            style={{
              background: activeSection === tab.id ? "var(--bg-surface)" : "transparent",
              color: activeSection === tab.id ? "var(--text-primary)" : "var(--text-muted)",
              boxShadow: activeSection === tab.id ? "var(--shadow-card)" : "none",
            }}
          >
            <tab.icon size={14} /> {tab.label}
          </button>
        ))}
      </div>

      {/* ── SECCIÓN: CUENTA ── */}
      {activeSection === "cuenta" && (
        <div className="space-y-4">
          {/* Info personal */}
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"
              style={{ color: "var(--text-secondary)" }}>
              <User size={14} style={{ color: "var(--text-muted)" }} /> Información personal
            </h2>
            <div className="space-y-3">
              {[
                { label: "Nombre completo", value: nombre },
                { label: "Correo electrónico", value: email },
                { label: "Proveedor de auth", value: user?.providerData?.[0]?.providerId ?? "local" },
                { label: "UID", value: (user?.uid?.slice(0, 16) ?? "—") + (user?.uid ? "..." : "") },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between py-3 last:border-0"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</span>
                  <span className="text-xs font-medium font-mono" style={{ color: "var(--text-secondary)" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Actividad reciente */}
          <div className="card-enterprise p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold flex items-center gap-2"
                style={{ color: "var(--text-secondary)" }}>
                <Activity size={14} style={{ color: "var(--text-muted)" }} /> Actividad reciente
              </h2>
              <button className="p-1.5 rounded-lg transition-colors"
                style={{ color: "var(--text-muted)" }}>
                <RefreshCw size={13} />
              </button>
            </div>
            <div className="space-y-2">
              {[
                { accion: "Acceso exitoso",       sistema: "Dashboard",       hora: "14:22" },
                { accion: "Cálculo Eléctrico",    sistema: "Herramientas",    hora: "12:05" },
                { accion: "Consulta Gas DS 66",   sistema: "Herramientas",    hora: "11:48" },
                { accion: "Proyecto creado",      sistema: "Proyectos",       hora: "09:30" },
              ].map((log, i) => (
                <div key={i} className="flex items-center gap-3 py-2.5 last:border-0"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "var(--primary)" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate" style={{ color: "var(--text-secondary)" }}>{log.accion}</p>
                    <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{log.sistema}</p>
                  </div>
                  <span className="text-[10px] shrink-0" style={{ color: "var(--text-muted)" }}>{log.hora}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Accesos rápidos */}
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"
              style={{ color: "var(--text-secondary)" }}>
              <Settings size={14} style={{ color: "var(--text-muted)" }} /> Configuración rápida
            </h2>
            <div className="space-y-1">
              {[
                { label: "Ir a Proyectos",    href: "/dashboard/proyectos",    icon: Cpu },
                { label: "Herramientas",      href: "/dashboard/herramientas", icon: Settings },
                { label: "Academia IA",       href: "/dashboard/estudio",      icon: Activity },
              ].map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href}>
                  <div className="flex items-center gap-3 px-3 py-3 rounded-xl transition-colors group cursor-pointer"
                    style={{ color: "var(--text-muted)" }}>
                    <Icon size={14} />
                    <span className="text-sm flex-1" style={{ color: "var(--text-secondary)" }}>{label}</span>
                    <ChevronRight size={13} style={{ color: "var(--text-muted)" }} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── SECCIÓN: APARIENCIA ── */}
      {activeSection === "apariencia" && (
        <div className="space-y-4">
          {/* Selector de temas */}
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold mb-1 flex items-center gap-2"
              style={{ color: "var(--text-secondary)" }}>
              <Palette size={14} style={{ color: "var(--text-muted)" }} /> Tema visual
            </h2>
            <p className="text-xs mb-5" style={{ color: "var(--text-muted)" }}>Elige la apariencia de la plataforma. Se guarda automáticamente.</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {themes.map(t => {
                const isActive = themeDefinition.id === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id as ThemeId)}
                    className="flex flex-col gap-3 p-4 rounded-xl border text-left transition-all"
                    style={{
                      background: isActive ? "var(--primary-muted)" : "var(--bg-elevated)",
                      borderColor: isActive ? "var(--primary)" : "var(--border-subtle)",
                    }}
                  >
                    {/* Preview */}
                    <div className="w-full h-10 rounded-lg overflow-hidden flex border"
                      style={{ borderColor: "var(--border-subtle)" }}>
                      <div className="w-1/3 h-full" style={{ background: t.preview.bg }} />
                      <div className="flex-1 h-full" style={{ background: t.preview.primary }} />
                      <div className="w-1/4 h-full" style={{ background: t.preview.accent }} />
                    </div>

                    <div className="flex items-center justify-between w-full">
                      <div>
                        <p className="text-xs font-medium leading-tight"
                          style={{ color: isActive ? "var(--text-primary)" : "var(--text-secondary)" }}>
                          {t.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          {t.tags.slice(0, 2).map(tag => (
                            <span key={tag} className="text-[8px] font-semibold px-1.5 py-0.5 rounded-full uppercase tracking-wider"
                              style={{ background: "var(--bg-overlay)", color: "var(--text-muted)", border: "1px solid var(--border-subtle)" }}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      {isActive && (
                        <div className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: "var(--primary)", color: "var(--text-inverse, #fff)" }}>
                          <Check size={11} />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tema activo */}
          <div className="card-enterprise p-5 flex items-center gap-4">
            <div
              className="w-12 h-12 rounded-xl border shrink-0 overflow-hidden"
              style={{ borderColor: "var(--border-subtle)", background: themeDefinition.preview.bg }}
            >
              <div className="w-full h-1/2" style={{ background: themeDefinition.preview.primary }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
                Tema activo: <span style={{ color: "var(--primary)" }}>{themeDefinition.name}</span>
              </p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{themeDefinition.description}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── SECCIÓN: SEGURIDAD ── */}
      {activeSection === "seguridad" && (
        <div className="space-y-4">
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"
              style={{ color: "var(--text-secondary)" }}>
              <Shield size={14} style={{ color: "var(--text-muted)" }} /> Estado de seguridad
            </h2>
            <div className="space-y-3">
              {[
                { label: "Autenticación",      value: "Google / Firebase",    ok: true  },
                { label: "2FA",                value: "No configurado",        ok: false },
                { label: "Sesión",             value: "Activa",                ok: true  },
                { label: "Último acceso",      value: "Hace unos momentos",    ok: true  },
              ].map(({ label, value, ok }) => (
                <div key={label} className="flex items-center justify-between py-3 last:border-0"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full"
                      style={{ background: ok ? "var(--status-success)" : "var(--status-warning)" }} />
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</span>
                  </div>
                  <span className="text-xs font-medium"
                    style={{ color: ok ? "var(--text-secondary)" : "var(--status-warning)" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Keys */}
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"
              style={{ color: "var(--text-secondary)" }}>
              <Key size={14} style={{ color: "var(--text-muted)" }} /> Acceso y sesión
            </h2>
            <div className="space-y-2">
              <button className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors group"
                style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                <span className="text-sm">Cambiar contraseña</span>
                <ChevronRight size={14} style={{ color: "var(--text-muted)" }} />
              </button>
              <button
                onClick={signOut}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors"
                style={{ borderColor: "rgba(239,68,68,0.20)", background: "rgba(239,68,68,0.08)", color: "var(--status-error)" }}
              >
                <span className="text-sm">Cerrar sesión</span>
                <LogOut size={14} />
              </button>
            </div>
          </div>

          {/* Info técnica */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border"
            style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
            <Cpu size={13} className="shrink-0" style={{ color: "var(--text-muted)" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
              ObraPro Chile · Sesión via Firebase Auth · UID: {user?.uid?.slice(0, 20)}...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
