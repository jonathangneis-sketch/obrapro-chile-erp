"use client";

import Link from "next/link";
import {
  Zap, Flame, Droplets, Thermometer, ArrowUpRight,
  Calculator, BarChart3, Ruler, Building2, Mountain,
  ShieldCheck,
} from "lucide-react";

const GRUPOS = [
  {
    titulo: "Instalaciones",
    items: [
      { label: "Eléctrico",      sub: "RIC N°01–19 · DS N°8/2019",      href: "/dashboard/herramientas/electrico",       icon: Zap         },
      { label: "Gas",            sub: "DS N°66/2007 · Renouard",         href: "/dashboard/herramientas/gas",             icon: Flame       },
      { label: "Agua Potable",   sub: "NCh 2485 · RIDDA · ACS DS 331",   href: "/dashboard/herramientas/sanitario",       icon: Droplets    },
      { label: "Alcantarillado", sub: "RIDDA DS N°50 · DS N°70 · NCh 2702", href: "/dashboard/herramientas/alcantarillado",  icon: Droplets    },
      { label: "Térmico",        sub: "NCh 853:2021 · OGUC · Etiqueta MINVU", href: "/dashboard/herramientas/termico",    icon: Thermometer },
    ],
  },
  {
    titulo: "Economía de Obra",
    items: [
      { label: "Cubicaciones",   sub: "NCh 353 · Hormigón · Albañilería", href: "/dashboard/herramientas/cubicaciones",   icon: Ruler       },
      { label: "APU Detallado",  sub: "NCh 1156 · Leyes Sociales 20%",   href: "/dashboard/herramientas/apu",             icon: Calculator  },
      { label: "Presupuesto",    sub: "CD + GG + Utilidad + IVA 19%",    href: "/dashboard/herramientas/presupuesto",     icon: BarChart3   },
    ],
  },
  {
    titulo: "Análisis Técnico",
    badge: "Referencia",
    items: [
      { label: "Estructural",       sub: "NCh 430 · NCh 433 · DS N°61",  href: "/dashboard/herramientas/estructural",     icon: Building2   },
      { label: "Mecánica de Suelos", sub: "NCh 1508 · USCS · Terzaghi", href: "/dashboard/herramientas/mecanica-suelos", icon: Mountain    },
    ],
  },
];

export default function HerramientasPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-16 pt-2">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Planillas de cálculo</h1>
        <p className="text-sm text-slate-500 mt-1">10 calculadores · Normativa chilena vigente · PDF exportable</p>
      </div>

      {/* Grupos */}
      {GRUPOS.map(grupo => (
        <section key={grupo.titulo}>
          <div className="flex items-center gap-3 mb-4">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{grupo.titulo}</h2>
            {grupo.badge && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-amber-500/30 text-amber-500/70 bg-amber-500/5">
                {grupo.badge}
              </span>
            )}
            <div className="flex-1 h-px bg-slate-700/50" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {grupo.items.map(item => (
              <Link key={item.href} href={item.href}>
                <div className="group flex items-center gap-4 p-4 rounded-xl bg-slate-800/50 border border-slate-700/40 hover:border-slate-600/60 hover:bg-slate-700/50 transition-all cursor-pointer">
                  <div className="w-9 h-9 rounded-lg bg-slate-800/50 flex items-center justify-center shrink-0 group-hover:bg-white/10 transition-colors">
                    <item.icon size={16} className="text-slate-400 group-hover:text-slate-200 transition-colors" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 leading-tight">{item.label}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed truncate">{item.sub}</p>
                  </div>
                  <ArrowUpRight size={13} className="text-slate-700 group-hover:text-slate-400 transition-colors shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {/* Disclaimer estructural */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-500/5 border border-amber-500/10">
        <ShieldCheck size={14} className="text-amber-500/50 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 leading-relaxed">
          Los módulos de Análisis Técnico entregan pre-dimensionamiento de referencia. El proyecto ejecutivo
          requiere firma de profesional habilitado (DS N°10/2018 · LGUC Art. 17).
        </p>
      </div>

      {/* Footer normativo */}
      <p className="text-[10px] text-slate-700 leading-relaxed">
        SEC RIC N°01–19 · RIDDA DS MOP N°50 · DS N°66/2007 · NCh 853:2021 · NCh 430 · NCh 1508 · NCh 1156 · OGUC Art. 4.1.10 · DS N°61
      </p>
    </div>
  );
}
