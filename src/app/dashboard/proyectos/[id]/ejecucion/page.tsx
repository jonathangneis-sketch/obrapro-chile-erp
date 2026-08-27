"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import {
  TrendingUp,
  Activity,
  AlertOctagon,
  CalendarClock,
  HardHat,
  ChevronRight,
  TrendingDown,
  CheckCircle2
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from "recharts";

// Mock Data para la Curva S (EVM)
const curveData = [
  { semana: "Sem 1", planeado: 2, real: 2, costo: 2.1 },
  { semana: "Sem 2", planeado: 5, real: 4, costo: 4.5 },
  { semana: "Sem 3", planeado: 12, real: 10, costo: 11 },
  { semana: "Sem 4", planeado: 22, real: 18, costo: 20 },
  { semana: "Sem 5", planeado: 35, real: 38, costo: 37 }, // Se recuperó y adelantó
  { semana: "Sem 6", planeado: 50, real: 52, costo: 50 },
  { semana: "Sem 7", planeado: 65, real: 66, costo: 64 },
  { semana: "Sem 8", planeado: 80, real: null, costo: null },
  { semana: "Sem 9", planeado: 92, real: null, costo: null },
  { semana: "Sem 10", planeado: 100, real: null, costo: null },
];

const partidasData = [
  { id: 1, nombre: "Instalación de Faena", peso: 5, avance: 100, estado: "success" },
  { id: 2, nombre: "Obra Gruesa", peso: 45, avance: 75, estado: "success" },
  { id: 3, nombre: "Terminaciones", peso: 25, avance: 15, estado: "warning" },
  { id: 4, nombre: "Instalaciones Eléctricas", peso: 15, avance: 40, estado: "success" },
  { id: 5, nombre: "Instalaciones Sanitarias", peso: 10, avance: 30, estado: "error" },
];

export default function EjecucionFisicaPage() {
  const params = useParams();
  const projectId = params?.id as string;
  const { activeProject } = useProject();
  const [loading, setLoading] = useState(true);

  // Simular carga
  useEffect(() => {
    setTimeout(() => setLoading(false), 600);
  }, []);

  // EVM Calculations (Mocked based on week 7)
  const planeadoActual = 65;
  const realActual = 66;
  const spi = (realActual / planeadoActual).toFixed(2); // Schedule Performance Index
  const cpi = (66 / 64).toFixed(2); // Cost Performance Index (EV/AC)

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] flex justify-center items-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505] pb-16 font-sans">
      
      {/* Ethereal Background glow - Indigo/Violet for Execution/EVM */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[500px] opacity-20 pointer-events-none z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/30 via-violet-500/5 to-transparent blur-[100px] rounded-full" />
      </div>

      <div className="max-w-[1600px] mx-auto w-full relative z-10 px-6 md:px-8 pt-8">
        
        {/* HEADER HERO */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 mb-4 inline-flex">
              <Activity size={12} className="text-indigo-600 dark:text-indigo-500" />
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-500">
                Earned Value Management
              </span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter leading-[1.1]">
              Avance Físico
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-3 font-medium max-w-xl">
              Control de ejecución y Curva S. Monitorea las desviaciones de plazo (SPI) y costo (CPI) según la metodología PMI.
            </p>
          </div>
          
          <div className="flex gap-3 shrink-0">
            <button className="h-11 px-5 rounded-[12px] font-bold text-sm text-white flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 shadow-[0_4px_14px_rgba(99,102,241,0.3)] hover:scale-[1.02] hover:shadow-[0_6px_20px_rgba(99,102,241,0.4)] transition-all">
              <HardHat size={18} />
              Cargar Avance Diario
            </button>
          </div>
        </div>

        {/* ── BENTO GRID KPIs (EVM) ── */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          
          {/* Main KPI: Avance Real */}
          <div className="md:col-span-2 bg-white dark:bg-zinc-900/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
              <TrendingUp size={64} className="text-indigo-500" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                <span className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-400">Progreso Físico Acumulado</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-6xl font-black font-mono tracking-tighter text-zinc-900 dark:text-white">
                  {realActual}%
                </span>
                <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  / {planeadoActual}% planeado
                </span>
              </div>
            </div>
            
            <div className="mt-6 flex items-center gap-3">
              <div className="flex-1 h-2 bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${realActual}%` }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  className={cn("h-full rounded-full", realActual >= planeadoActual ? "bg-emerald-500" : "bg-red-500")}
                />
              </div>
              <span className={cn("text-xs font-bold", realActual >= planeadoActual ? "text-emerald-500" : "text-red-500")}>
                {realActual >= planeadoActual ? "+1.5% Adelantado" : "Atrasado"}
              </span>
            </div>
          </div>

          {/* SPI */}
          <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-2 block" title="Schedule Performance Index">SPI (Cronograma)</span>
              <span className={cn("text-4xl font-black font-mono tracking-tighter", Number(spi) >= 1 ? "text-emerald-500" : "text-red-500")}>
                {spi}
              </span>
            </div>
            <div className={cn("mt-4 flex items-center gap-2 text-xs font-medium w-fit px-2.5 py-1 rounded-md", Number(spi) >= 1 ? "text-emerald-600 bg-emerald-500/10" : "text-red-600 bg-red-500/10")}>
              {Number(spi) >= 1 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {Number(spi) >= 1 ? "Buen Ritmo" : "Atraso de Cronograma"}
            </div>
          </div>

          {/* CPI */}
          <div className="bg-white dark:bg-zinc-900/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] p-6 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-[0.15em] text-zinc-400 mb-2 block" title="Cost Performance Index">CPI (Costo)</span>
              <span className={cn("text-4xl font-black font-mono tracking-tighter", Number(cpi) >= 1 ? "text-emerald-500" : "text-red-500")}>
                {cpi}
              </span>
            </div>
            <div className={cn("mt-4 flex items-center gap-2 text-xs font-medium w-fit px-2.5 py-1 rounded-md", Number(cpi) >= 1 ? "text-emerald-600 bg-emerald-500/10" : "text-red-600 bg-red-500/10")}>
              {Number(cpi) >= 1 ? <CheckCircle2 size={14} /> : <AlertOctagon size={14} />}
              {Number(cpi) >= 1 ? "Bajo Presupuesto" : "Sobrecosto"}
            </div>
          </div>

        </div>

        {/* ── CHARTS & PARTIDAS GRID ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Curva S Chart */}
          <div className="lg:col-span-2 bg-white/40 dark:bg-zinc-900/40 backdrop-blur-xl border border-white/20 dark:border-white/5 rounded-[24px] p-6 shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Curva S</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">Progreso Acumulado vs Planeado</p>
              </div>
              <div className="flex gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-sm bg-zinc-300 dark:bg-zinc-700" />
                  <span className="text-xs font-medium text-zinc-500">Planeado</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-sm bg-indigo-500" />
                  <span className="text-xs font-medium text-zinc-500">Real</span>
                </div>
              </div>
            </div>
            
            <div className="h-[350px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorReal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorPlaneado" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a1a1aa" stopOpacity={0.1} />
                      <stop offset="95%" stopColor="#a1a1aa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    dataKey="semana" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#71717a' }}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#71717a' }}
                    tickFormatter={(val) => `${val}%`}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(0,0,0,0.8)', 
                      borderRadius: '12px', 
                      border: '1px solid rgba(255,255,255,0.1)',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 600
                    }}
                    itemStyle={{ color: '#fff' }}
                  />
                  {/* Línea actual (Semana 7) */}
                  <ReferenceLine x="Sem 7" stroke="#6366f1" strokeDasharray="3 3" strokeOpacity={0.5} />
                  
                  <Area 
                    type="monotone" 
                    dataKey="planeado" 
                    stroke="#a1a1aa" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorPlaneado)" 
                    name="Avance Planeado"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="real" 
                    stroke="#6366f1" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorReal)" 
                    name="Avance Real"
                    activeDot={{ r: 6, fill: '#6366f1', stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Breakdown Partidas */}
          <div className="bg-white/40 dark:bg-zinc-900/40 backdrop-blur-xl border border-white/20 dark:border-white/5 rounded-[24px] p-6 shadow-lg flex flex-col">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 mb-1">Macro Partidas</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mb-6">Desglose de avance por frente de trabajo</p>
            
            <div className="flex-1 space-y-5 overflow-y-auto custom-scrollbar pr-2">
              {partidasData.map((partida) => (
                <div key={partida.id} className="group">
                  <div className="flex justify-between items-end mb-2">
                    <div>
                      <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 group-hover:text-indigo-500 transition-colors">{partida.nombre}</h4>
                      <span className="text-[10px] font-semibold text-zinc-400">Peso: {partida.peso}%</span>
                    </div>
                    <span className="text-sm font-black font-mono text-zinc-900 dark:text-white">{partida.avance}%</span>
                  </div>
                  <div className="h-2 w-full bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${partida.avance}%` }}
                      transition={{ duration: 1 }}
                      className={cn(
                        "h-full rounded-full",
                        partida.estado === "success" ? "bg-emerald-500" :
                        partida.estado === "warning" ? "bg-amber-500" : "bg-red-500"
                      )}
                    />
                  </div>
                </div>
              ))}
            </div>

            <button className="w-full mt-6 py-3 rounded-[12px] text-xs font-bold text-zinc-700 dark:text-zinc-300 bg-zinc-200/50 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2">
              Ver Presupuesto Completo <ChevronRight size={14} />
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
