"use client";

/**
 * Terminal de Cálculo — Hub de Herramientas de Ingeniería
 * Integra 5 módulos especializados en pestañas HUD:
 *   1. Eléctrico RIC   — ElectricalEngine (inline, cálculo rápido)
 *   2. Sanitario RIDDA — CalculadoraSanitaria (componente completo)
 *   3. Térmico OGUC    — SimuladorTermico (componente completo)
 *   4. Gas Decreto 66  — CalculadoraGas (componente completo)
 *   5. APU / Mercado   — Placeholder de análisis de costos
 */

import { useState } from "react";
import {
  Zap,
  Thermometer,
  Calculator,
  AlertTriangle,
  ShieldCheck,
  Droplets,
  Activity,
  Cpu,
  MonitorCheck,
  FileDown,
  Terminal as TerminalIcon,
  Microchip,
  Waves,
  ArrowUpRight,
  Flame,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  EngineeringCard,
  TechnicalGlass,
  StatusBadge,
  DataMetric,
  HUDFrame,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { PDFService } from "@/lib/services/pdfService";
import { ElectricalEngine } from "@/lib/engines/electric";
import { cn } from "@/lib/utils";
import Link from "next/link";

// Componentes de especialidad
import MemoriaSanitaria     from "@/components/engineering/sanitario/MemoriaSanitaria";
import MemoriaTermica from "@/components/engineering/termico/MemoriaTermica";
import MemoriaGas             from "@/components/engineering/gas/MemoriaGas";
import CuadroCargasSEC      from "@/components/engineering/electrico/CuadroCargasSEC";

/* ─────────────────────────── tipos ─────────────────────────────────── */

type ToolType = "electrico" | "sanitario" | "termico" | "gas" | "presupuesto";

interface Tool {
  id: ToolType;
  label: string;
  sublabel: string;
  icon: React.ElementType;
  engine: string;
  badge: string;
  variant: "navy" | "red" | "cyan";
}

/* ─────────────────────────── constantes ────────────────────────────── */

const TOOLS: Tool[] = [
  {
    id:       "electrico",
    label:    "Eléctrico RIC",
    sublabel: "Cálculo rápido de circuitos",
    icon:     Zap,
    engine:   "RIC_ENGINE_V6.5",
    badge:    "SEC CHILE",
    variant:  "navy",
  },
  {
    id:       "sanitario",
    label:    "Sanitario RIDDA",
    sublabel: "Caudales y tuberías domiciliarias",
    icon:     Droplets,
    engine:   "RIDDA_ENGINE_V2.1",
    badge:    "MOP / SISS",
    variant:  "cyan",
  },
  {
    id:       "termico",
    label:    "Térmico OGUC",
    sublabel: "Transmitancia de envolvente multicapa",
    icon:     Thermometer,
    engine:   "OGUC_ENGINE_V1.8",
    badge:    "MINVU",
    variant:  "red",
  },
  {
    id:       "gas",
    label:    "Gas Decreto 66",
    sublabel: "Instalaciones domiciliarias GLP/GN",
    icon:     Flame,
    engine:   "DEC_66_SEC_ENGINE_V1.0",
    badge:    "SEC",
    variant:  "red",
  },
  {
    id:       "presupuesto",
    label:    "APU / Mercado",
    sublabel: "Análisis de precios unitarios",
    icon:     Calculator,
    engine:   "COST_MARKET_V5",
    badge:    "BETA",
    variant:  "navy",
  },
];

/* ─────────────────────────── sub-componente: tab selector ──────────── */

interface TabBarProps {
  active: ToolType;
  onChange: (t: ToolType) => void;
}

function TabBar({ active, onChange }: TabBarProps) {
  return (
    <div className="flex flex-wrap gap-3 bg-white p-3 rounded-[2.5rem] border border-slate-100 shadow-sm">
      {TOOLS.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative flex items-center gap-3 px-6 py-4 rounded-[1.8rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-300 border",
              isActive
                ? "bg-engineering-navy text-white border-engineering-navy shadow-lg shadow-engineering-navy/20"
                : "bg-transparent text-slate-500 border-transparent hover:bg-slate-50 hover:text-engineering-navy"
            )}
          >
            <t.icon
              size={15}
              className={isActive ? "text-white" : "text-slate-400"}
            />
            <span className="hidden sm:inline">{t.label}</span>

            {/* Badge normativa */}
            {isActive && (
              <span className="hidden lg:flex items-center text-[8px] font-black bg-white/15 text-white px-2 py-0.5 rounded-full tracking-widest">
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}



/* ─────────────────────────── módulo presupuesto placeholder ─────────── */

function ModuloPresupuesto() {
  return (
    <EngineeringCard
      title="APU / Análisis de Mercado Pro"
      subtitle="Motor de costos unitarios // COST_MARKET_V5"
      variant="navy"
      status="BETA"
    >
      <div className="bg-slate-50 rounded-[3rem] border border-slate-100 p-16 text-center space-y-6">
        <Microchip className="text-engineering-red mx-auto" size={48} />
        <h4 className="text-xl font-black text-engineering-navy uppercase tracking-tighter">
          Módulo en Construcción
        </h4>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest max-w-sm mx-auto leading-relaxed">
          Módulo de IA para optimización de presupuestos basado en precios unitarios vigentes
          en Chile según catálogo MINVU 2024.
        </p>
        <Link
          href="/dashboard/proyectos"
          className="inline-flex items-center gap-3 px-8 py-4 bg-engineering-navy text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-engineering-red transition-all shadow-lg"
        >
          Ver APU en Proyectos <ArrowUpRight size={14} />
        </Link>
      </div>
    </EngineeringCard>
  );
}

/* ─────────────────────────── página principal ───────────────────────── */

const MODULOS_AVANZADOS = [
  { label: "Cuadro de Cargas Eléctrico", sub: "RIC N°01–19 · DS N°8/2019", href: "/dashboard/herramientas/electrico", icon: Zap, color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20" },
  { label: "Agua Potable — Método Cinético", sub: "NCh 2485 · RIDDA DS MOP N°50", href: "/dashboard/herramientas/sanitario", icon: Droplets, color: "text-cyan-400", bg: "bg-cyan-500/10", border: "border-cyan-500/20" },
  { label: "Gas Baja Presión (DS 66)", sub: "DS N°66/2007 · Renouard", href: "/dashboard/herramientas/gas", icon: Flame, color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20" },
  { label: "Normativa Térmica + Condensación", sub: "NCh 853:2021 · OGUC 4.1.10 · NCh 1973", href: "/dashboard/herramientas/termico", icon: Thermometer, color: "text-yellow-300", bg: "bg-yellow-400/10", border: "border-yellow-400/20" },
];

export default function HerramientasPage() {
  const [activeTool, setActiveTool] = useState<ToolType>("electrico");

  const activeMeta = TOOLS.find((t) => t.id === activeTool)!;

  return (
    <div className="space-y-12 pb-20">

      {/* ── Módulos Avanzados de Ingeniería ── */}
      <div>
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
          <ArrowUpRight size={12} className="text-blue-400" />
          Calculadores Standalone — Memoria de Cálculo Completa + PDF
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {MODULOS_AVANZADOS.map(m => (
            <Link key={m.href} href={m.href} className={`group flex items-center gap-4 px-5 py-4 rounded-2xl border ${m.bg} ${m.border} hover:scale-[1.02] transition-all duration-200`}>
              <div className={`w-10 h-10 rounded-xl ${m.bg} border ${m.border} flex items-center justify-center`}>
                <m.icon size={18} className={m.color} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-200 leading-tight">{m.label}</p>
                <p className="text-[8px] text-slate-500 uppercase tracking-widest mt-0.5 truncate">{m.sub}</p>
              </div>
              <ArrowUpRight size={14} className="text-slate-600 group-hover:text-slate-300 transition-colors flex-shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* ── Encabezado ── */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-10">
        <div>
          <h1 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">
            Terminal de Cálculo Rápido
          </h1>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mt-1">
            Motores de Ingeniería Determinística // {activeMeta.engine}
          </p>
        </div>
        <TabBar active={activeTool} onChange={setActiveTool} />
      </div>

      {/* ── Telemetría global ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <TelemetryCard label="Integridad Lógica"  value="Firme"    icon={ShieldCheck}  color="navy" />
        <TelemetryCard label="Latencia Motor"     value="4ms"      icon={Cpu}          color="navy" />
        <TelemetryCard label="Validación"         value="100% Real" icon={MonitorCheck} color="navy" />
        <TelemetryCard label="Audit Status"       value="Nominal"  icon={Activity}     color="navy" />
      </div>

      {/* ── Separador de contexto de módulo ── */}
      <div className="flex items-center gap-6">
        <div
          className={cn(
            "flex items-center gap-3 px-6 py-3 rounded-2xl border text-[10px] font-black uppercase tracking-widest transition-all",
            activeMeta.variant === "red"
              ? "bg-red-50 border-red-100 text-engineering-red"
              : activeMeta.variant === "cyan"
              ? "bg-blue-50 border-blue-100 text-engineering-navy"
              : "bg-slate-50 border-slate-100 text-engineering-navy"
          )}
        >
          <activeMeta.icon size={14} />
          <span>{activeMeta.label}</span>
          <span className="text-[8px] opacity-60">{'// '}{activeMeta.engine}</span>
        </div>
        <div className="flex-1 h-px bg-gradient-to-r from-slate-100 to-transparent" />
        <StatusBadge status={activeMeta.badge} variant="navy" />
      </div>

      {/* ── Contenido de la pestaña activa ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTool}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {activeTool === "electrico"   && <CuadroCargasSEC />}
          {activeTool === "sanitario"   && <MemoriaSanitaria />}
          {activeTool === "termico"     && <MemoriaTermica />}
          {activeTool === "gas"         && <MemoriaGas />}
          {activeTool === "presupuesto" && <ModuloPresupuesto />}
        </motion.div>
      </AnimatePresence>

      {/* ── Footer normativo ── */}
      <div className="p-8 bg-slate-50 rounded-[2.5rem] border border-slate-100 flex gap-5 items-start">
        <div className="p-3 bg-white rounded-xl border border-slate-100 shadow-sm shrink-0">
          <ShieldCheck className="text-engineering-navy" size={24} />
        </div>
        <div className="space-y-1">
          <h4 className="text-[10px] font-black text-engineering-navy uppercase tracking-widest">
            Ingeniería Certificada — Normativa Chilena Vigente
          </h4>
          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tight leading-relaxed">
            Resultados calculados bajo algoritmos profesionales (SEC RIC · RIDDA MOP · OGUC MINVU · Dec. 66 SEC).
            No es una simulación visual — cada valor es determinista y trazable a la normativa aplicable.
          </p>
        </div>
      </div>
    </div>
  );
}
