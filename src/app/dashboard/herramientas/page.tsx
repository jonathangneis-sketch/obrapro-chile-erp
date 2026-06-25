"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Zap, Flame, Droplets, Thermometer, ArrowUpRight,
  Calculator, BarChart3, Ruler, Building2, Mountain,
  ShieldCheck, ChevronRight, BookOpen, ExternalLink,
  Waves, Activity, CheckCircle2, AlertTriangle, List,
} from "lucide-react";

// ─── Tipos de herramienta ──────────────────────────────────────────────────────

interface Herramienta {
  label:     string;
  sub:       string;
  href:      string;
  icon:      React.ElementType;
  normativas: string[];
  color:     string;
  colorBg:   string;
  colorBorder: string;
  estado:    "activo" | "referencia";
  descripcion: string;
  outputs:   string[];
}

// ─── Datos ─────────────────────────────────────────────────────────────────────

const HERRAMIENTAS_INSTALACIONES: Herramienta[] = [
  {
    label: "Eléctrico",
    sub: "Cuadro de Cargas BT",
    href: "/dashboard/herramientas/electrico",
    icon: Zap,
    normativas: ["RIC N°4", "DS N°8/2019", "IEC 60364"],
    color: "text-yellow-400",
    colorBg: "bg-yellow-500/10",
    colorBorder: "border-yellow-500/25",
    estado: "activo",
    descripcion: "Dimensiona conductores, disyuntores, diferenciales y ductos para instalaciones BT monofásicas y trifásicas.",
    outputs: ["Sección conductor PVC/XLPE", "Disyuntor + Diferencial 30mA", "ΔV terminal ≤3%", "Ocupación ducto DN", "Equilibrio de fases"],
  },
  {
    label: "Gas",
    sub: "Caudales · Tuberías · Empalme",
    href: "/dashboard/herramientas/gas",
    icon: Flame,
    normativas: ["DS N°66/2007", "NCh 3/Of.71", "Renouard"],
    color: "text-orange-400",
    colorBg: "bg-orange-500/10",
    colorBorder: "border-orange-500/25",
    estado: "activo",
    descripcion: "Calcula caudales, diámetros de tubería y presiones para instalaciones de gas domiciliario e industrial.",
    outputs: ["Caudal total (m³/h)", "Diámetro tubería Cu/Ac/HDPE", "ΔP admisible", "Clase empalme SEC-Gas"],
  },
  {
    label: "Agua Potable",
    sub: "RIDDA · NCh 2485 · ACS DS 331",
    href: "/dashboard/herramientas/sanitario",
    icon: Droplets,
    normativas: ["RIDDA DS N°50", "NCh 2485", "DS N°331"],
    color: "text-blue-400",
    colorBg: "bg-blue-500/10",
    colorBorder: "border-blue-500/25",
    estado: "activo",
    descripcion: "Dimensiona red domiciliaria de agua fría y caliente sanitaria con método RIDDA y caudal de diseño.",
    outputs: ["Caudal probable Hunter", "Diámetro red ramales", "Pérdida de carga", "ACS centralizado DS 331"],
  },
  {
    label: "Alcantarillado",
    sub: "RIDDA DS N°70 · NCh 2702",
    href: "/dashboard/herramientas/alcantarillado",
    icon: Waves,
    normativas: ["DS N°70", "DS N°50", "NCh 2702"],
    color: "text-cyan-400",
    colorBg: "bg-cyan-500/10",
    colorBorder: "border-cyan-500/25",
    estado: "activo",
    descripcion: "Dimensiona colectores, cámaras y trazados de aguas servidas domiciliarias por gravedad.",
    outputs: ["Caudal UHD", "Diámetro colector mín. 100mm", "Pendiente Manning", "Cámara de inspección"],
  },
  {
    label: "Térmico",
    sub: "NCh 853:2021 · Etiqueta MINVU",
    href: "/dashboard/herramientas/termico",
    icon: Thermometer,
    normativas: ["NCh 853:2021", "OGUC Art.4.1.10", "DS N°80"],
    color: "text-red-400",
    colorBg: "bg-red-500/10",
    colorBorder: "border-red-500/25",
    estado: "activo",
    descripcion: "Verifica transmitancia térmica de muros, techos y pisos. Calcula demanda de calefacción y etiqueta MINVU.",
    outputs: ["U [W/m²K] por envolvente", "Resistencia Rt", "Etiqueta energética A–G", "Cumple OGUC"],
  },
];

const HERRAMIENTAS_ECONOMIA: Herramienta[] = [
  {
    label: "Cubicaciones",
    sub: "NCh 353 · Hormigón · Albañilería",
    href: "/dashboard/herramientas/cubicaciones",
    icon: Ruler,
    normativas: ["NCh 353", "NCh 430", "MINVU tabla B"],
    color: "text-violet-400",
    colorBg: "bg-violet-500/10",
    colorBorder: "border-violet-500/25",
    estado: "activo",
    descripcion: "Cuantifica materiales de obra gruesa y terminaciones por partidas, con desglose por m² y m³.",
    outputs: ["Hormigón (m³)", "Acero (kg)", "Albañilería (m²)", "Moldajes (m²)"],
  },
  {
    label: "APU Detallado",
    sub: "NCh 1156 · Leyes Sociales 65%",
    href: "/dashboard/herramientas/apu",
    icon: Calculator,
    normativas: ["NCh 1156", "CChC 2024", "ONDAC MO-2024"],
    color: "text-emerald-400",
    colorBg: "bg-emerald-500/10",
    colorBorder: "border-emerald-500/25",
    estado: "activo",
    descripcion: "Análisis de precios unitarios con MO categorizada, leyes sociales 65% (mín. 60% CChC/ONDAC/MINVU 2024), materiales y equipos.",
    outputs: ["Costo MO × (1 + LS 65%)", "Costo materiales consumo", "Costo herramientas", "APU total ($/unidad)"],
  },
  {
    label: "Itemizado",
    sub: "Cubicaciones × APU → Presupuesto",
    href: "/dashboard/herramientas/itemizado",
    icon: List,
    normativas: ["NCh 353", "NCh 1156", "ONDAC 2024"],
    color: "text-orange-400",
    colorBg: "bg-orange-500/10",
    colorBorder: "border-orange-500/25",
    estado: "activo",
    descripcion: "Integra las cantidades de Cubicaciones con los precios unitarios APU para generar el itemizado de obra y enviarlo al Presupuesto Maestro.",
    outputs: ["Cantidades con merma NCh 353", "P.Unit. ref. ONDAC 2024", "Total neto por partida", "→ Presupuesto Maestro"],
  },
  {
    label: "Presupuesto",
    sub: "CD + GG + Utilidad + IVA 19%",
    href: "/dashboard/herramientas/presupuesto",
    icon: BarChart3,
    normativas: ["NCh 1156", "OGUC", "SII Ley IVA"],
    color: "text-teal-400",
    colorBg: "bg-teal-500/10",
    colorBorder: "border-teal-500/25",
    estado: "activo",
    descripcion: "Genera presupuesto maestro de obra con desglose CD, GG, utilidad contratista e IVA 19%.",
    outputs: ["Costo directo (CD)", "Gastos generales 12%", "Utilidad 8%", "Total c/IVA 19%"],
  },
];

const HERRAMIENTAS_ANALISIS: Herramienta[] = [
  {
    label: "Estructural",
    sub: "NCh 430 · NCh 433 · DS N°61",
    href: "/dashboard/herramientas/estructural",
    icon: Building2,
    normativas: ["NCh 430:2008", "NCh 433:2009", "DS N°61"],
    color: "text-indigo-400",
    colorBg: "bg-indigo-500/10",
    colorBorder: "border-indigo-500/25",
    estado: "referencia",
    descripcion: "Pre-dimensionamiento de elementos de hormigón armado y acero estructural bajo norma sísmica chilena.",
    outputs: ["Losa HA (cm)", "Viga continua sección", "Columna P/f'c·Ag", "Zona sísmica DS N°61"],
  },
  {
    label: "Mecánica de Suelos",
    sub: "NCh 1508 · USCS · Terzaghi",
    href: "/dashboard/herramientas/mecanica-suelos",
    icon: Mountain,
    normativas: ["NCh 1508", "NCh 2369", "DS N°61"],
    color: "text-amber-400",
    colorBg: "bg-amber-500/10",
    colorBorder: "border-amber-500/25",
    estado: "referencia",
    descripcion: "Clasificación USCS, capacidad portante Terzaghi, correlaciones SPT, asentamientos y percolación.",
    outputs: ["Clasificación USCS", "q_adm (kN/m²)", "SPT N1(60)", "Asentamiento δ (mm)"],
  },
];

// ─── Componente Card ───────────────────────────────────────────────────────────

function HerramientaCard({ h, index }: { h: Herramienta; index: number }) {
  const [hover, setHover] = useState(false);
  const Icon = h.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3, ease: "easeOut" }}
    >
      <Link href={h.href}>
        <div
          className={`group relative flex flex-col h-full rounded-2xl border transition-all duration-300 overflow-hidden cursor-pointer
            ${h.colorBorder} ${h.colorBg}
            hover:shadow-xl hover:scale-[1.015] hover:-translate-y-0.5`}
          style={{ background: "rgba(15, 23, 42, 0.7)", backdropFilter: "blur(12px)" }}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          {/* Glow top */}
          <div className={`absolute inset-x-0 top-0 h-px opacity-60 ${h.colorBg} blur-sm`} />

          <div className="p-5 flex-1 flex flex-col">
            {/* Header */}
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-xl ${h.colorBg} border ${h.colorBorder} flex items-center justify-center shrink-0`}>
                <Icon size={18} className={h.color} />
              </div>
              <div className="flex items-center gap-2">
                {h.estado === "referencia" ? (
                  <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full border border-amber-500/30 text-amber-400 bg-amber-500/10 font-bold uppercase tracking-wider">
                    <AlertTriangle size={8} />
                    Referencia
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full border border-emerald-500/30 text-emerald-400 bg-emerald-500/10 font-bold uppercase tracking-wider">
                    <CheckCircle2 size={8} />
                    Activo
                  </span>
                )}
                <motion.div
                  animate={{ x: hover ? 2 : 0, y: hover ? -2 : 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <ArrowUpRight size={15} className="text-slate-600 group-hover:text-slate-300 transition-colors" />
                </motion.div>
              </div>
            </div>

            {/* Title */}
            <p className="text-base font-black text-slate-100 leading-tight mb-0.5">{h.label}</p>
            <p className="text-[10px] text-slate-500 mb-3 font-medium">{h.sub}</p>

            {/* Description */}
            <p className="text-[11px] text-slate-400 leading-relaxed mb-4 flex-1">{h.descripcion}</p>

            {/* Outputs */}
            <div className="space-y-1 mb-4">
              {h.outputs.map((out) => (
                <div key={out} className="flex items-center gap-1.5">
                  <ChevronRight size={9} className={`${h.color} shrink-0`} />
                  <span className="text-[10px] text-slate-400 font-medium">{out}</span>
                </div>
              ))}
            </div>

            {/* Normativa badges */}
            <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/5">
              {h.normativas.map((n) => (
                <span
                  key={n}
                  className="text-[8px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider"
                  style={{ background: "rgba(255,255,255,0.05)", color: "#94A3B8", border: "1px solid rgba(255,255,255,0.08)" }}
                >
                  {n}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

// ─── Sección ───────────────────────────────────────────────────────────────────

function Seccion({
  titulo, badge, descripcion, items, startIndex,
}: {
  titulo: string;
  badge?: string;
  descripcion: string;
  items: Herramienta[];
  startIndex: number;
}) {
  return (
    <section>
      {/* Section header */}
      <div className="flex items-center gap-4 mb-5">
        <div>
          <div className="flex items-center gap-3 mb-0.5">
            <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">{titulo}</h2>
            {badge && (
              <span className="text-[9px] px-2 py-0.5 rounded-full border border-amber-500/30 text-amber-400/80 bg-amber-500/5 font-bold uppercase tracking-wider">
                {badge}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600">{descripcion}</p>
        </div>
        <div className="flex-1 h-px bg-gradient-to-r from-slate-700/60 to-transparent" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((h, i) => (
          <HerramientaCard key={h.href} h={h} index={startIndex + i} />
        ))}
      </div>
    </section>
  );
}

// ─── PAGE ──────────────────────────────────────────────────────────────────────

export default function HerramientasPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-20 pt-1">

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-2xl border border-slate-700/40 p-6"
        style={{ background: "linear-gradient(135deg, rgba(15,23,42,0.9) 0%, rgba(30,58,95,0.4) 100%)" }}
      >
        {/* Background decoration */}
        <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full opacity-10"
          style={{ background: "radial-gradient(circle, #2D6BE4 0%, transparent 70%)" }} />
        <div className="absolute -left-10 -bottom-10 w-48 h-48 rounded-full opacity-5"
          style={{ background: "radial-gradient(circle, #eab308 0%, transparent 70%)" }} />

        <div className="relative">
          {/* Label */}
          <div className="flex items-center gap-2 mb-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20">
              <Activity size={10} className="text-blue-400" />
              <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Diseño e Ingeniería</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle2 size={10} className="text-emerald-400" />
              <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">10 herramientas · Normativa chilena vigente</span>
            </div>
          </div>

          <h1 className="text-3xl font-black text-slate-50 tracking-tight mb-2">
            Planillas de Cálculo
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
            Calculadoras normativas para instalaciones, economía de obra y análisis técnico.
            Cumplimiento automático con la normativa chilena vigente (SEC, MINVU, SISS, MOP).
            Exportación a <strong className="text-slate-300">PDF profesional</strong> y <strong className="text-slate-300">Word para visado</strong>.
          </p>

          {/* Stats row */}
          <div className="flex flex-wrap gap-4 mt-5">
            {[
              { label: "Instalaciones",    val: "5", color: "text-blue-400"    },
              { label: "Economía de Obra", val: "3", color: "text-emerald-400" },
              { label: "Análisis Técnico", val: "2", color: "text-amber-400"   },
              { label: "Normativas",       val: "30+",color: "text-purple-400" },
            ].map(({ label, val, color }) => (
              <div key={label} className="flex items-baseline gap-1.5">
                <span className={`text-xl font-black ${color}`}>{val}</span>
                <span className="text-[10px] text-slate-500 font-medium">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* ── SECCIÓN: Instalaciones ───────────────────────────────────────── */}
      <Seccion
        titulo="Instalaciones"
        descripcion="Cálculo normativo de especialidades según reglamentos SEC, SISS, MOP y OGUC"
        items={HERRAMIENTAS_INSTALACIONES}
        startIndex={0}
      />

      {/* ── SECCIÓN: Economía de Obra ────────────────────────────────────── */}
      <Seccion
        titulo="Economía de Obra"
        descripcion="Cubicaciones, análisis de precios unitarios y presupuesto maestro con IVA"
        items={HERRAMIENTAS_ECONOMIA}
        startIndex={5}
      />

      {/* ── SECCIÓN: Análisis Técnico ────────────────────────────────────── */}
      <Seccion
        titulo="Análisis Técnico"
        badge="Referencia"
        descripcion="Pre-dimensionamiento orientativo — requiere firma de profesional habilitado para visado"
        items={HERRAMIENTAS_ANALISIS}
        startIndex={8}
      />

      {/* ── DISCLAIMER NORMATIVO ─────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.4 }}
        className="rounded-2xl border border-amber-500/15 bg-amber-500/5 p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldCheck size={16} className="text-amber-500/60 shrink-0 mt-0.5" />
          <div>
            <p className="text-[10px] font-black text-amber-500/70 uppercase tracking-wider mb-1.5">
              Aviso Legal — Módulos de Análisis Técnico
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              Los módulos de <strong className="text-slate-400">Estructural</strong> y <strong className="text-slate-400">Mecánica de Suelos</strong> entregan
              pre-dimensionamiento de referencia orientativa. El proyecto ejecutivo requiere{" "}
              <strong className="text-slate-400">firma de profesional habilitado</strong> (Arquitecto/Ingeniero Civil) según{" "}
              DS N°10/2018 · LGUC Art. 17 · Ord. Municipal.
            </p>
            <p className="text-[10px] text-slate-600 mt-2">
              Los demás módulos (Eléctrico, Gas, Sanitario, Alcantarillado, Térmico) son herramientas de apoyo técnico.
              El proyectista especialista es responsable de validar los resultados ante los organismos competentes (SEC, SISS, DOM, SEREMI MINVU).
            </p>
          </div>
        </div>
      </motion.div>

      {/* ── FOOTER NORMATIVO ─────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
        className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
      >
        <div className="flex items-start gap-2">
          <BookOpen size={12} className="text-slate-600 shrink-0 mt-0.5" />
          <p className="text-[10px] text-slate-600 leading-relaxed font-mono">
            SEC RIC N°01–19 · RIDDA DS MOP N°50 · DS N°66/2007 · NCh 853:2021 · NCh 430:2008 · NCh 433:2009 ·
            NCh 1508 · NCh 1156 · NCh 2485 · NCh 2702 · OGUC Art. 4.1.10 · DS N°61 · DS N°80 · DS N°331 · DS N°70
          </p>
        </div>
      </motion.div>

    </div>
  );
}
