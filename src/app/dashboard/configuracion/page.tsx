"use client";

/**
 * /dashboard/configuracion — Hub de Configuración del Sistema.
 *
 * Antes era una maqueta estática: 6 tarjetas <div> sin navegación (0 href /
 * onClick), colores fuera del design system y textos falsos ("Stripe", cuando
 * el pago real es Flow). Las páginas reales (equipo, roles-rbac, parámetros,
 * integraciones, catálogos) existían pero quedaban huérfanas porque este hub
 * no enlazaba a ninguna.
 *
 * Ahora cada tarjeta navega a su módulo real y usa los tokens del design
 * system (var(--…)), igual que los hubs de RRHH / Finanzas / Legal.
 */

import React from "react";
import Link from "next/link";
import {
  Settings,
  Users,
  ShieldCheck,
  SlidersHorizontal,
  Plug,
  Boxes,
  CreditCard,
  ArrowRight,
} from "lucide-react";

type Accent = "blue" | "emerald" | "purple" | "cyan" | "orange" | "amber";

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: Accent;
  hint: string;
  group: "acceso" | "operacion" | "cuenta";
}

/**
 * Mapa de acentos con valores explícitos. NO usamos clases dinámicas de Tailwind
 * (`bg-${accent}-500/10`): en Tailwind v4 el escáner no lee template literals, así
 * que esas utilidades con opacidad nunca se generan y el tinte saldría transparente.
 * Con estilos inline garantizamos el color en cualquier build.
 */
const ACCENT: Record<Accent, { fg: string; bg: string; border: string }> = {
  blue: { fg: "#3b82f6", bg: "rgba(59,130,246,0.10)", border: "rgba(59,130,246,0.20)" },
  emerald: { fg: "#10b981", bg: "rgba(16,185,129,0.10)", border: "rgba(16,185,129,0.20)" },
  purple: { fg: "#a855f7", bg: "rgba(168,85,247,0.10)", border: "rgba(168,85,247,0.20)" },
  cyan: { fg: "#06b6d4", bg: "rgba(6,182,212,0.10)", border: "rgba(6,182,212,0.20)" },
  orange: { fg: "#f97316", bg: "rgba(249,115,22,0.10)", border: "rgba(249,115,22,0.20)" },
  amber: { fg: "#f59e0b", bg: "rgba(245,158,11,0.10)", border: "rgba(245,158,11,0.20)" },
};

const MODULES: ModuleConfig[] = [
  {
    title: "Equipo y Usuarios",
    description:
      "Miembros de la organización, invitaciones y restablecimiento de contraseñas. Fuente única de membresía y roles.",
    href: "/dashboard/configuracion/equipo",
    icon: Users,
    accent: "blue",
    hint: "Miembros e invitaciones",
    group: "acceso",
  },
  {
    title: "Roles y Accesos (RBAC)",
    description:
      "Matriz de permisos por módulo. Define qué puede ver y editar cada rol (owner, editor, lector y roles de aplicación).",
    href: "/dashboard/configuracion/roles-rbac",
    icon: ShieldCheck,
    accent: "emerald",
    hint: "Permisos por módulo",
    group: "acceso",
  },
  {
    title: "Parámetros Maestros",
    description:
      "Leyes sociales, topes imponibles, UF/UTM/IPC y valores por defecto que alimentan liquidaciones y presupuestos.",
    href: "/dashboard/configuracion/parametros",
    icon: SlidersHorizontal,
    accent: "purple",
    hint: "Leyes sociales · UF/UTM",
    group: "operacion",
  },
  {
    title: "Catálogos Base",
    description:
      "Recursos, partidas y APU de referencia que comparten los proyectos. Base de cubicaciones y presupuestos.",
    href: "/dashboard/configuracion/catalogos",
    icon: Boxes,
    accent: "cyan",
    hint: "Recursos · Partidas · APU",
    group: "operacion",
  },
  {
    title: "Integraciones API",
    description:
      "Conexiones con servicios externos (Previred, ERP, webhooks) y credenciales de la organización.",
    href: "/dashboard/configuracion/integraciones",
    icon: Plug,
    accent: "orange",
    hint: "Previred · ERP · Webhooks",
    group: "operacion",
  },
  {
    title: "Suscripción y Pagos",
    description:
      "Plan contratado, uso de licencias, facturas y método de pago (Flow). Estado de la suscripción de la organización.",
    href: "/dashboard/billing",
    icon: CreditCard,
    accent: "amber",
    hint: "Plan · Facturas · Flow",
    group: "cuenta",
  },
];

const GROUPS = [
  {
    id: "acceso",
    label: "Acceso y Seguridad",
    description: "Quién entra y qué puede hacer",
  },
  {
    id: "operacion",
    label: "Operación y Datos Maestros",
    description: "Valores base que alimentan toda la plataforma",
  },
  { id: "cuenta", label: "Cuenta", description: "Suscripción y facturación" },
] as const;

function ModuleCard({ mod }: { mod: ModuleConfig }) {
  const Icon = mod.icon;
  const c = ACCENT[mod.accent];
  return (
    <Link
      href={mod.href}
      className="group relative flex flex-col justify-between p-6 rounded-2xl transition-all duration-300 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:shadow-xl hover:-translate-y-0.5 overflow-hidden"
    >
      <div className="relative z-10 flex items-start justify-between mb-6">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center border group-hover:scale-105 transition-transform duration-300"
          style={{ background: c.bg, color: c.fg, borderColor: c.border }}
        >
          <Icon size={22} strokeWidth={1.6} />
        </div>
        <div className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center border border-[var(--border-subtle)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] transition-colors">
          <ArrowRight
            size={14}
            className="text-[var(--text-secondary)] group-hover:text-white transition-colors"
          />
        </div>
      </div>
      <div className="relative z-10">
        <h3 className="font-sora text-lg font-bold tracking-tight text-[var(--text-primary)] mb-2 group-hover:text-[var(--primary)] transition-colors">
          {mod.title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed font-medium min-h-[56px]">
          {mod.description}
        </p>
        <div className="mt-4 flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-4">
          {mod.hint}
        </div>
      </div>
    </Link>
  );
}

export default function ConfiguracionHubPage() {
  return (
    <div className="min-h-screen max-w-[1400px] mx-auto px-6 md:px-12 pb-24 pt-12">
      <div className="mb-14">
        <div className="flex items-center gap-3 mb-6">
          <div
            className="relative flex items-center justify-center w-8 h-8 rounded-xl border"
            style={{ background: ACCENT.amber.bg, borderColor: ACCENT.amber.border }}
          >
            <Settings size={16} className="relative z-10" style={{ color: ACCENT.amber.fg }} />
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
            Sistema / Configuración
          </span>
        </div>
        <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-4 font-sora">
          Configuración del{" "}
          <span className="italic font-serif font-normal text-[var(--primary)]">
            Sistema
          </span>
        </h1>
        <p className="text-base text-[var(--text-secondary)] leading-relaxed font-medium max-w-3xl">
          Parámetros globales, acceso del equipo, datos maestros e integraciones
          de la organización.
        </p>
      </div>

      <div className="space-y-12">
        {GROUPS.map((grp) => {
          const mods = MODULES.filter((m) => m.group === grp.id);
          if (mods.length === 0) return null;
          return (
            <section key={grp.id}>
              <div className="mb-5">
                <h2 className="font-sora text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  {grp.label}
                </h2>
                <p className="text-[12px] text-[var(--text-muted)] font-medium">
                  {grp.description}
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {mods.map((mod) => (
                  <ModuleCard key={mod.href} mod={mod} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
