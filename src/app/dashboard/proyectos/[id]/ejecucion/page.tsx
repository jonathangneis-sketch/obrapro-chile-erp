"use client";

import React, { useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import {
  TrendingUp,
  Activity,
  AlertOctagon,
  HardHat,
  ChevronRight,
  TrendingDown,
  CheckCircle2,
  BookOpen,
  Camera,
  BarChart3
} from "lucide-react";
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
import { MobileFieldNav } from "@/components/obra/MobileFieldNav";
import { DailyLogForm } from "@/components/obra/DailyLogForm";
import { QuickObservation } from "@/components/obra/QuickObservation";

// Mock Data para la Curva S (EVM)
const curveData = [
  { semana: "Sem 1", planeado: 2, real: 2 },
  { semana: "Sem 2", planeado: 5, real: 4 },
  { semana: "Sem 3", planeado: 12, real: 10 },
  { semana: "Sem 4", planeado: 22, real: 18 },
  { semana: "Sem 5", planeado: 35, real: 38 },
  { semana: "Sem 6", planeado: 50, real: 52 },
  { semana: "Sem 7", planeado: 65, real: 66 },
  { semana: "Sem 8", planeado: 80, real: null },
  { semana: "Sem 9", planeado: 92, real: null },
  { semana: "Sem 10", planeado: 100, real: null },
];

const partidasData = [
  { id: 1, nombre: "INSTALACIÓN DE FAENA", peso: 5, avance: 100, estado: "success" },
  { id: 2, nombre: "OBRA GRUESA", peso: 45, avance: 75, estado: "success" },
  { id: 3, nombre: "TERMINACIONES", peso: 25, avance: 15, estado: "warning" },
  { id: 4, nombre: "INSTALACIONES ELÉCTRICAS", peso: 15, avance: 40, estado: "success" },
  { id: 5, nombre: "INSTALACIONES SANITARIAS", peso: 10, avance: 30, estado: "error" },
];

export default function EjecucionFisicaPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params?.id as string;
  const { activeProject } = useProject();
  const [loading, setLoading] = useState(true);
  
  // Tab state: 'dashboard', 'rdo', 'punchlist'
  const [activeTab, setActiveTab] = useState(searchParams?.get("tab") || "dashboard");

  // Update tab if URL changes
  useEffect(() => {
    const tab = searchParams?.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  useEffect(() => {
    setTimeout(() => setLoading(false), 400);
  }, []);

  // EVM Calculations (Mocked based on week 7)
  const planeadoActual = 65;
  const realActual = 66;
  const spi = (realActual / planeadoActual).toFixed(2); 
  const cpi = (66 / 64).toFixed(2); 

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex justify-center items-center">
        <div className="font-mono font-black uppercase text-2xl animate-pulse text-[var(--text-primary)]">
          CARGANDO MÓDULO TERRENO...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-zinc-50 pb-24 font-sans selection:bg-[#F97316] selection:text-white">
      <div className="max-w-[1600px] mx-auto w-full px-4 md:px-8 pt-8">
        
        {/* HEADER HERO (BRUTALIST) */}
        <div className="mb-8 border-b-4 border-[var(--text-primary)] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-primary)] text-white font-mono font-black text-xs uppercase tracking-widest mb-4">
              <Activity size={14} />
              <span>CONTROL DE OBRA / FASE EJECUCIÓN</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] uppercase tracking-tighter leading-none">
              AVANCE FÍSICO
            </h1>
            <p className="font-mono text-xs text-zinc-600 uppercase tracking-widest mt-4 max-w-xl border-l-2 border-[#F97316] pl-3">
              MÓDULO DE CONTROL EN TERRENO Y EARNED VALUE MANAGEMENT (EVM). <br/>
              ALINEADO A ESTÁNDARES OGUC/LGUC.
            </p>
          </div>
          
          {/* Desktop Tabs */}
          <div className="hidden md:flex gap-3 shrink-0">
            <button 
              onClick={() => setActiveTab("dashboard")}
              className={cn(
                "h-12 px-6 font-mono font-black text-xs uppercase flex items-center gap-2 border-2 transition-colors",
                activeTab === "dashboard" ? "bg-[var(--text-primary)] text-white border-[var(--text-primary)]" : "bg-white text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-zinc-100"
              )}
            >
              <BarChart3 size={16} /> Dashboards EVM
            </button>
            <button 
              onClick={() => setActiveTab("rdo")}
              className={cn(
                "h-12 px-6 font-mono font-black text-xs uppercase flex items-center gap-2 border-2 transition-colors",
                activeTab === "rdo" ? "bg-[#F97316] text-white border-black" : "bg-white text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-zinc-100"
              )}
            >
              <BookOpen size={16} /> Libro de Obra (RDO)
            </button>
            <button 
              onClick={() => setActiveTab("punchlist")}
              className={cn(
                "h-12 px-6 font-mono font-black text-xs uppercase flex items-center gap-2 border-2 transition-colors",
                activeTab === "punchlist" ? "bg-[var(--text-primary)] text-white border-[var(--text-primary)]" : "bg-white text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-zinc-100"
              )}
            >
              <Camera size={16} /> Punchlist
            </button>
          </div>
        </div>

        {/* CONTENT RENDERER */}
        {activeTab === "dashboard" && (
          <div className="animate-in fade-in slide-in-from-bottom-4">
            {/* ── BENTO GRID KPIs (EVM) BRUTALIST ── */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              
              {/* Main KPI: Avance Real */}
              <div className="md:col-span-2 bg-white border-2 border-[var(--text-primary)] p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between relative">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-3 h-3 bg-[#F97316] animate-pulse" />
                    <span className="font-mono text-xs font-black uppercase tracking-widest text-zinc-500">Progreso Físico Acumulado</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-7xl font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">
                      {realActual}%
                    </span>
                    <span className="text-sm font-mono font-bold text-zinc-500 uppercase">
                      / {planeadoActual}% PROYECTADO
                    </span>
                  </div>
                </div>
                
                <div className="mt-8 flex items-center gap-4">
                  <div className="flex-1 h-4 bg-zinc-200 border border-[var(--text-primary)] relative">
                    <div 
                      style={{ width: `${realActual}%` }}
                      className={cn("absolute top-0 left-0 h-full border-r border-black", realActual >= planeadoActual ? "bg-emerald-500" : "bg-red-500")}
                    />
                  </div>
                  <span className={cn("font-mono text-xs font-black uppercase", realActual >= planeadoActual ? "text-emerald-600" : "text-red-600")}>
                    {realActual >= planeadoActual ? "+1.5% ADELANTO" : "ATRASADO"}
                  </span>
                </div>
              </div>

              {/* SPI */}
              <div className="bg-white border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-black uppercase tracking-widest text-zinc-500 mb-4 block" title="Schedule Performance Index">SPI (CRONOGRAMA)</span>
                  <span className={cn("text-6xl font-black font-mono tracking-tighter leading-none", Number(spi) >= 1 ? "text-emerald-500" : "text-red-500")}>
                    {spi}
                  </span>
                </div>
                <div className={cn("mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2", Number(spi) >= 1 ? "border-emerald-500 text-emerald-700 bg-emerald-50" : "border-red-500 text-red-700 bg-red-50")}>
                  {Number(spi) >= 1 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                  {Number(spi) >= 1 ? "A RITMO" : "ATRASO CRÍTICO"}
                </div>
              </div>

              {/* CPI */}
              <div className="bg-white border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-black uppercase tracking-widest text-zinc-500 mb-4 block" title="Cost Performance Index">CPI (COSTO)</span>
                  <span className={cn("text-6xl font-black font-mono tracking-tighter leading-none", Number(cpi) >= 1 ? "text-emerald-500" : "text-red-500")}>
                    {cpi}
                  </span>
                </div>
                <div className={cn("mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2", Number(cpi) >= 1 ? "border-emerald-500 text-emerald-700 bg-emerald-50" : "border-red-500 text-red-700 bg-red-50")}>
                  {Number(cpi) >= 1 ? <CheckCircle2 size={16} /> : <AlertOctagon size={16} />}
                  {Number(cpi) >= 1 ? "BAJO PPT" : "SOBRECOSTO"}
                </div>
              </div>
            </div>

            {/* ── CHARTS & PARTIDAS GRID ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Curva S Chart */}
              <div className="lg:col-span-2 bg-white border-2 border-[var(--text-primary)] p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center justify-between mb-8 border-b-2 border-black pb-4">
                  <div>
                    <h3 className="text-xl font-black font-mono uppercase text-[var(--text-primary)]">CURVA S (EVM)</h3>
                    <p className="text-[10px] font-mono text-zinc-500 font-bold uppercase tracking-widest mt-1">PROGRESO ACUMULADO VS PROYECTADO</p>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border border-black bg-zinc-200" />
                      <span className="font-mono text-[10px] font-bold uppercase text-zinc-600">PLANEADO</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border border-black bg-[#F97316]" />
                      <span className="font-mono text-[10px] font-bold uppercase text-zinc-600">REAL</span>
                    </div>
                  </div>
                </div>
                
                <div className="h-[400px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={curveData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                      <XAxis 
                        dataKey="semana" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', fill: '#52525b' }}
                        dy={10}
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', fill: '#52525b' }}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#fff', 
                          border: '2px solid #000',
                          borderRadius: '0px',
                          boxShadow: '4px 4px 0px 0px rgba(0,0,0,1)',
                          fontFamily: 'monospace',
                          fontSize: '12px',
                          fontWeight: 900,
                          textTransform: 'uppercase'
                        }}
                      />
                      <ReferenceLine x="Sem 7" stroke="#F97316" strokeDasharray="3 3" strokeWidth={2} />
                      <Area 
                        type="step" 
                        dataKey="planeado" 
                        stroke="#a1a1aa" 
                        strokeWidth={2}
                        fillOpacity={0.2} 
                        fill="#a1a1aa" 
                        name="PLANEADO"
                      />
                      <Area 
                        type="step" 
                        dataKey="real" 
                        stroke="#000000" 
                        strokeWidth={3}
                        fillOpacity={0.1} 
                        fill="#F97316" 
                        name="REAL"
                        activeDot={{ r: 6, fill: '#F97316', stroke: '#000', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Breakdown Partidas */}
              <div className="bg-white border-2 border-[var(--text-primary)] p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col">
                <h3 className="text-xl font-black font-mono uppercase text-[var(--text-primary)]">MACRO PARTIDAS</h3>
                <p className="text-[10px] font-mono text-zinc-500 font-bold uppercase tracking-widest mt-1 mb-6 border-b-2 border-black pb-4">DESGLOSE DE AVANCE</p>
                
                <div className="flex-1 space-y-6 overflow-y-auto">
                  {partidasData.map((partida) => (
                    <div key={partida.id} className="group">
                      <div className="flex justify-between items-end mb-2">
                        <div>
                          <h4 className="font-mono text-xs font-black uppercase text-[var(--text-primary)]">{partida.nombre}</h4>
                          <span className="font-mono text-[10px] font-bold text-zinc-500 uppercase">PESO: {partida.peso}%</span>
                        </div>
                        <span className="text-lg font-black font-mono text-[var(--text-primary)]">{partida.avance}%</span>
                      </div>
                      <div className="h-4 w-full bg-zinc-100 border border-black relative">
                        <div 
                          style={{ width: `${partida.avance}%` }}
                          className={cn(
                            "absolute top-0 left-0 h-full border-r border-black",
                            partida.estado === "success" ? "bg-emerald-500" :
                            partida.estado === "warning" ? "bg-amber-400" : "bg-red-500"
                          )}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button className="w-full mt-8 py-4 border-2 border-[var(--text-primary)] bg-white font-mono font-black uppercase text-xs hover:bg-zinc-100 transition-colors flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  VER PRESUPUESTO COMPLETO <ChevronRight size={16} />
                </button>
              </div>

            </div>
          </div>
        )}

        {/* RDO TAB */}
        {activeTab === "rdo" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 pt-4">
            <DailyLogForm />
          </div>
        )}

        {/* PUNCHLIST TAB */}
        {activeTab === "punchlist" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 pt-4">
            <QuickObservation />
          </div>
        )}
      </div>

      <MobileFieldNav projectId={projectId} />
    </div>
  );
}
