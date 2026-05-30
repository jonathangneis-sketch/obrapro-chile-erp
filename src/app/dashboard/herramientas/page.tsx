"use client";

/**
 * Hub de Herramientas de Ingeniería — 10 Planillas Profesionales
 * 3 grupos: Instalaciones / Economía / Análisis
 */

import Link from "next/link";
import {
  Zap, Flame, Droplets, Thermometer, ArrowUpRight,
  Calculator, BarChart3, Ruler, ShieldCheck,
} from "lucide-react";

// ─── Módulos ─────────────────────────────────────────────────────────────────

const INSTALACIONES = [
  {
    label: "Cuadro de Cargas Eléctrico",
    sub: "RIC N°01–19 · DS N°8/2019 · SEC",
    href: "/dashboard/herramientas/electrico",
    icon: Zap,
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/20",
    badge: "SEC",
  },
  {
    label: "Gas Baja Presión",
    sub: "DS N°66/2007 · Renouard · Simultaneidad",
    href: "/dashboard/herramientas/gas",
    icon: Flame,
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
    badge: "SEC",
  },
  {
    label: "Agua Potable — Cinético",
    sub: "NCh 2485 · RIDDA DS N°50 · ACS DS 331",
    href: "/dashboard/herramientas/sanitario",
    icon: Droplets,
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/20",
    badge: "MOP",
  },
  {
    label: "Alcantarillado",
    sub: "RIDDA DS N°50 · DS N°70 · NCh 2702",
    href: "/dashboard/herramientas/alcantarillado",
    icon: Droplets,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    badge: "MOP",
  },
  {
    label: "Normativa Térmica",
    sub: "NCh 853:2021 · OGUC · Etiqueta MINVU",
    href: "/dashboard/herramientas/termico",
    icon: Thermometer,
    color: "text-yellow-300",
    bg: "bg-yellow-400/10",
    border: "border-yellow-400/20",
    badge: "MINVU",
  },
];

const ECONOMIA = [
  {
    label: "Cubicaciones",
    sub: "NCh 353 · NCh 1156 · Hormigón / Albañilería",
    href: "/dashboard/herramientas/cubicaciones",
    icon: Ruler,
    color: "text-purple-400",
    bg: "bg-purple-500/10",
    border: "border-purple-500/20",
    badge: "NCh 353",
  },
  {
    label: "APU Detallado",
    sub: "NCh 1156 · Mat + MO + Herr · LS 20%",
    href: "/dashboard/herramientas/apu",
    icon: Calculator,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    badge: "NCh 1156",
  },
  {
    label: "Presupuesto Maestro",
    sub: "CD + GG + Utilidad + IVA 19% · NCh 1156",
    href: "/dashboard/herramientas/presupuesto",
    icon: BarChart3,
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    badge: "NCh 1156",
  },
];

const ANALISIS = [
  {
    label: "Pre-dim. Estructural",
    sub: "NCh 430 · NCh 433 · DS N°61 · Referencia",
    href: "/dashboard/herramientas/estructural",
    icon: ShieldCheck,
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
    badge: "NCh 430",
    disclaimer: true,
  },
  {
    label: "Mecánica de Suelos",
    sub: "NCh 1508 · USCS · Terzaghi · SPT · Ref.",
    href: "/dashboard/herramientas/mecanica-suelos",
    icon: ShieldCheck,
    color: "text-stone-400",
    bg: "bg-stone-500/10",
    border: "border-stone-500/20",
    badge: "NCh 1508",
    disclaimer: true,
  },
];

// ─── Componente tarjeta ───────────────────────────────────────────────────────

interface ModCard {
  label: string;
  sub: string;
  href: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
  badge: string;
  disclaimer?: boolean;
}

function ModuloCard({ m }: { m: ModCard }) {
  return (
    <Link
      href={m.href}
      className={`group relative flex items-center gap-4 px-5 py-4 rounded-2xl border ${m.bg} ${m.border} hover:scale-[1.02] transition-all duration-200`}
    >
      <div className={`w-10 h-10 rounded-xl ${m.bg} border ${m.border} flex items-center justify-center shrink-0`}>
        <m.icon size={18} className={m.color} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-200 leading-tight">{m.label}</p>
          {m.disclaimer && (
            <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/20 shrink-0">Ref.</span>
          )}
        </div>
        <p className="text-[8px] text-slate-500 uppercase tracking-widest mt-0.5 truncate">{m.sub}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full bg-white/10 text-slate-400">{m.badge}</span>
        <ArrowUpRight size={14} className="text-slate-600 group-hover:text-slate-300 transition-colors" />
      </div>
    </Link>
  );
}

// ─── Página ───────────────────────────────────────────────────────────────────

export default function HerramientasPage() {
  return (
    <div className="space-y-10 pb-20">

      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-slate-100 uppercase tracking-tighter flex items-center gap-3">
          <span className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
            <Calculator size={22} className="text-blue-400" />
          </span>
          Planillas de Ingeniería
        </h1>
        <p className="text-[11px] font-black text-slate-500 uppercase tracking-[0.4em] mt-1">
          10 Calculadores Profesionales · Normativa Chilena Vigente · PDF Exportable
        </p>
      </div>

      {/* ── INSTALACIONES ── */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="h-px flex-1 bg-gradient-to-r from-cyan-500/30 to-transparent" />
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-cyan-400">Instalaciones</p>
          <div className="h-px flex-1 bg-gradient-to-l from-cyan-500/30 to-transparent" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {INSTALACIONES.map(m => <ModuloCard key={m.href} m={m} />)}
        </div>
      </div>

      {/* ── ECONOMÍA ── */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="h-px flex-1 bg-gradient-to-r from-amber-500/30 to-transparent" />
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-amber-400">Economía de Obra</p>
          <div className="h-px flex-1 bg-gradient-to-l from-amber-500/30 to-transparent" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {ECONOMIA.map(m => <ModuloCard key={m.href} m={m} />)}
        </div>
      </div>

      {/* ── ANÁLISIS ── */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="h-px flex-1 bg-gradient-to-r from-orange-500/30 to-transparent" />
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-orange-400">Análisis Técnico — Referencia</p>
          <div className="h-px flex-1 bg-gradient-to-l from-orange-500/30 to-transparent" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ANALISIS.map(m => <ModuloCard key={m.href} m={m} />)}
        </div>
        <p className="text-[8px] text-slate-700 mt-3 uppercase tracking-widest">
          ⚠ Los módulos marcados como &ldquo;Ref.&rdquo; entregan pre-dimensionamiento orientativo. El proyecto ejecutivo requiere firma de profesional habilitado.
        </p>
      </div>

      {/* Footer normativo */}
      <div className="p-6 bg-white/3 rounded-[2.5rem] border border-white/10 flex gap-5 items-start">
        <div className="p-3 bg-white/5 rounded-xl border border-white/10 shrink-0">
          <ShieldCheck className="text-blue-400" size={22} />
        </div>
        <div className="space-y-1">
          <h4 className="text-[10px] font-black text-slate-200 uppercase tracking-widest">
            Ingeniería Certificada — Normativa Chilena Vigente
          </h4>
          <p className="text-[9px] text-slate-500 font-bold uppercase tracking-tight leading-relaxed">
            SEC RIC N°01–N°19 · RIDDA DS MOP N°50 · DS N°66/2007 (Gas) · NCh 853:2021 (Térmico) ·
            NCh 430 (Hormigón) · NCh 1508 (Suelos) · NCh 1156 (APU/Presupuesto) · OGUC Art. 4.1.10 · DS N°61 (Sismo)
          </p>
        </div>
      </div>
    </div>
  );
}
