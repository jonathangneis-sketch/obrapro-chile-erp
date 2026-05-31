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
            <div className="w-16 h-16 rounded-2xl bg-engineering-red flex items-center justify-center text-white text-2xl font-bold">
              {inicial}
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-400 border-2 border-[#0f172a]" />
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-slate-100 truncate">{nombre}</h1>
          <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-0.5">
            <Mail size={12} /> {email}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 font-medium">
              Sesión activa
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700/50 text-slate-400 border border-slate-700/50 font-medium">
              Estudios MVP
            </span>
          </div>
        </div>

        <button
          onClick={signOut}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors text-sm font-medium shrink-0"
        >
          <LogOut size={14} /> Salir
        </button>
      </div>

      {/* ── Tabs navegación ── */}
      <div className="flex gap-1 p-1 bg-slate-800/50 rounded-xl border border-slate-700/40">
        {([
          { id: "cuenta",      label: "Cuenta",      icon: User    },
          { id: "apariencia",  label: "Apariencia",   icon: Palette },
          { id: "seguridad",   label: "Seguridad",    icon: Shield  },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all",
              activeSection === tab.id
                ? "bg-[#0f172a] text-slate-100 shadow-sm"
                : "text-slate-500 hover:text-slate-300"
            )}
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
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <User size={14} className="text-slate-500" /> Información personal
            </h2>
            <div className="space-y-3">
              {[
                { label: "Nombre completo", value: nombre },
                { label: "Correo electrónico", value: email },
                { label: "Proveedor de auth", value: user?.providerData?.[0]?.providerId ?? "local" },
                { label: "UID", value: (user?.uid?.slice(0, 16) ?? "—") + (user?.uid ? "..." : "") },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between py-3 border-b border-slate-700/30 last:border-0">
                  <span className="text-xs text-slate-500">{label}</span>
                  <span className="text-xs text-slate-300 font-medium font-mono">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Actividad reciente */}
          <div className="card-enterprise p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <Activity size={14} className="text-slate-500" /> Actividad reciente
              </h2>
              <button className="p-1.5 rounded-lg hover:bg-white/5 transition-colors text-slate-600 hover:text-slate-400">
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
                <div key={i} className="flex items-center gap-3 py-2.5 border-b border-slate-700/20 last:border-0">
                  <div className="w-1.5 h-1.5 rounded-full bg-engineering-red shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-300 font-medium truncate">{log.accion}</p>
                    <p className="text-[10px] text-slate-600">{log.sistema}</p>
                  </div>
                  <span className="text-[10px] text-slate-600 shrink-0">{log.hora}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Accesos rápidos */}
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Settings size={14} className="text-slate-500" /> Configuración rápida
            </h2>
            <div className="space-y-1">
              {[
                { label: "Ir a Proyectos",    href: "/dashboard/proyectos",    icon: Cpu },
                { label: "Herramientas",      href: "/dashboard/herramientas", icon: Settings },
                { label: "Academia IA",       href: "/dashboard/estudio",      icon: Activity },
              ].map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href}>
                  <div className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors group cursor-pointer">
                    <Icon size={14} className="text-slate-600 group-hover:text-slate-400 transition-colors" />
                    <span className="text-sm text-slate-400 group-hover:text-slate-200 transition-colors flex-1">{label}</span>
                    <ChevronRight size={13} className="text-slate-700 group-hover:text-slate-500 transition-colors" />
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
            <h2 className="text-sm font-semibold text-slate-300 mb-1 flex items-center gap-2">
              <Palette size={14} className="text-slate-500" /> Tema visual
            </h2>
            <p className="text-xs text-slate-600 mb-5">Elige la apariencia de la plataforma. Se guarda automáticamente.</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {themes.map(t => {
                const isActive = themeDefinition.id === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id as ThemeId)}
                    className={cn(
                      "flex flex-col gap-3 p-4 rounded-xl border text-left transition-all",
                      isActive
                        ? "border-engineering-red/60 bg-engineering-red/8"
                        : "border-slate-700/40 bg-slate-800/40 hover:border-slate-600/60 hover:bg-slate-700/40"
                    )}
                  >
                    {/* Preview */}
                    <div className="w-full h-10 rounded-lg overflow-hidden border border-white/10 flex">
                      <div className="w-1/3 h-full" style={{ background: t.preview.bg }} />
                      <div className="flex-1 h-full" style={{ background: t.preview.primary }} />
                      <div className="w-1/4 h-full" style={{ background: t.preview.accent }} />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className={cn("text-xs font-medium leading-tight", isActive ? "text-slate-100" : "text-slate-300")}>
                          {t.name}
                        </p>
                        <p className="text-[10px] text-slate-600 mt-0.5">
                          {t.dark ? "Oscuro" : "Claro"}
                        </p>
                      </div>
                      {isActive && (
                        <div className="w-5 h-5 rounded-full bg-engineering-red flex items-center justify-center shrink-0">
                          <Check size={11} className="text-white" />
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
              className="w-12 h-12 rounded-xl border border-white/10 shrink-0 overflow-hidden"
              style={{ background: themeDefinition.preview.bg }}
            >
              <div className="w-full h-1/2" style={{ background: themeDefinition.preview.primary }} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-200">Tema activo: <span className="text-engineering-red">{themeDefinition.name}</span></p>
              <p className="text-xs text-slate-500 mt-0.5">{themeDefinition.description}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── SECCIÓN: SEGURIDAD ── */}
      {activeSection === "seguridad" && (
        <div className="space-y-4">
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Shield size={14} className="text-slate-500" /> Estado de seguridad
            </h2>
            <div className="space-y-3">
              {[
                { label: "Autenticación",      value: "Google / Firebase",    ok: true  },
                { label: "2FA",                value: "No configurado",        ok: false },
                { label: "Sesión",             value: "Activa",                ok: true  },
                { label: "Último acceso",      value: "Hace unos momentos",    ok: true  },
              ].map(({ label, value, ok }) => (
                <div key={label} className="flex items-center justify-between py-3 border-b border-slate-700/30 last:border-0">
                  <div className="flex items-center gap-2">
                    <div className={cn("w-1.5 h-1.5 rounded-full", ok ? "bg-emerald-400" : "bg-amber-400")} />
                    <span className="text-xs text-slate-400">{label}</span>
                  </div>
                  <span className={cn("text-xs font-medium", ok ? "text-slate-300" : "text-amber-400")}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Keys */}
          <div className="card-enterprise p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Key size={14} className="text-slate-500" /> Acceso y sesión
            </h2>
            <div className="space-y-2">
              <button className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-700/40 bg-slate-800/40 hover:bg-slate-700/40 transition-colors group">
                <span className="text-sm text-slate-400 group-hover:text-slate-200 transition-colors">Cambiar contraseña</span>
                <ChevronRight size={14} className="text-slate-600" />
              </button>
              <button
                onClick={signOut}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-red-500/20 bg-red-500/8 hover:bg-red-500/15 transition-colors"
              >
                <span className="text-sm text-red-400">Cerrar sesión</span>
                <LogOut size={14} className="text-red-400" />
              </button>
            </div>
          </div>

          {/* Info técnica */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-800/30 border border-slate-700/30">
            <Cpu size={13} className="text-slate-600 shrink-0" />
            <p className="text-[10px] text-slate-600 leading-relaxed">
              Estudios MVP · Sesión via Firebase Auth · UID: {user?.uid?.slice(0, 20)}...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
