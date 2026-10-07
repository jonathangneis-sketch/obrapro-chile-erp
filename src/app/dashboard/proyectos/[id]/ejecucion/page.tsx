"use client";

import React, { useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  TrendingUp,
  Activity,
  AlertOctagon,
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
import Link from "next/link";
import { MobileFieldNav } from "@/components/obra/MobileFieldNav";
import { QuickObservation } from "@/components/obra/QuickObservation";
import { evmService, EVMKpis } from "@/lib/services/evmService";

export default function EjecucionFisicaPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params?.id as string;
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<EVMKpis | null>(null);

  // Tab state: 'dashboard', 'rdo', 'punchlist'
  const [activeTab, setActiveTab] = useState(searchParams?.get("tab") || "dashboard");

  // Update tab if URL changes
  useEffect(() => {
    const tab = searchParams?.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  // Carga de KPIs reales (EV/AC/SPI/CPI, Curva S y Macro Partidas) — ver evmService.
  // Reemplaza los datos mock que tenía este dashboard antes de la auditoría
  // "OBRAPRO Enterprise OS" (2026-09-30).
  useEffect(() => {
    if (!projectId) return;
    let cancelado = false;
    setLoading(true);
    evmService
      .calcularKpis(projectId)
      .then((data) => {
        if (!cancelado) setKpis(data);
      })
      .catch((err) => {
        console.error("Error calculando KPIs de ejecución:", err);
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [projectId]);

  const planeadoActual = kpis?.avancePlaneado ?? 0;
  const realActual = kpis?.avanceReal ?? 0;
  const spi = kpis?.spi != null ? kpis.spi.toFixed(2) : "—";
  const cpi = kpis?.cpi != null ? kpis.cpi.toFixed(2) : "—";
  const curveData = kpis?.curvaS.map((p) => ({
    semana: p.fecha,
    planeado: p.planeado,
    real: p.real,
  })) ?? [];
  const partidasData = kpis?.macroPartidas ?? [];

  if (loading) {
    return (
      <div className="min-h-[50dvh] py-24 px-4 bg-[var(--bg-base)] flex justify-center items-center">
        <div className="font-mono font-black uppercase text-2xl animate-pulse text-[var(--text-primary)] text-center">
          CARGANDO MÓDULO TERRENO...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[var(--bg-elevated)] pb-24 font-sans selection:bg-[var(--primary)] selection:text-[var(--bg-surface)]">
      <div className="max-w-[1600px] mx-auto w-full px-4 @3xl:px-8 pt-8">
        
        {/* HEADER HERO (BRUTALIST) */}
        <div className="mb-8 border-b-4 border-[var(--text-primary)] pb-6 flex flex-col @5xl:flex-row @5xl:items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="inline-flex max-w-full items-center gap-2 px-3 py-1 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-black text-xs uppercase tracking-widest mb-4">
              <Activity size={14} className="shrink-0" />
              <span>CONTROL DE OBRA / FASE EJECUCIÓN</span>
            </div>
            <h1 className="text-4xl @3xl:text-6xl break-words font-black text-[var(--text-primary)] uppercase tracking-tighter leading-none">
              AVANCE FÍSICO
            </h1>
            <p className="font-mono text-xs text-[var(--text-secondary)] uppercase tracking-widest mt-4 max-w-xl border-l-2 border-[var(--primary)] pl-3">
              MÓDULO DE CONTROL EN TERRENO Y EARNED VALUE MANAGEMENT (EVM). <br/>
              ALINEADO A ESTÁNDARES OGUC/LGUC.
            </p>
          </div>
          
          {/* Desktop Tabs */}
          <div className="hidden md:flex gap-3 min-w-0 max-w-full overflow-x-auto">
            <button 
              onClick={() => setActiveTab("dashboard")}
              className={cn(
                "h-12 px-6 shrink-0 whitespace-nowrap font-mono font-black text-xs uppercase flex items-center gap-2 border-2 transition-colors",
                activeTab === "dashboard" ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]" : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-[var(--bg-base)]"
              )}
            >
              <BarChart3 size={16} /> Dashboards EVM
            </button>
            <button 
              onClick={() => setActiveTab("rdo")}
              className={cn(
                "h-12 px-6 shrink-0 whitespace-nowrap font-mono font-black text-xs uppercase flex items-center gap-2 border-2 transition-colors",
                activeTab === "rdo" ? "bg-[var(--primary)] text-[var(--bg-surface)] border-[var(--text-primary)]" : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-[var(--bg-base)]"
              )}
            >
              <BookOpen size={16} /> Libro de Obra (RDO)
            </button>
            <button 
              onClick={() => setActiveTab("punchlist")}
              className={cn(
                "h-12 px-6 shrink-0 whitespace-nowrap font-mono font-black text-xs uppercase flex items-center gap-2 border-2 transition-colors",
                activeTab === "punchlist" ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]" : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-[var(--bg-base)]"
              )}
            >
              <Camera size={16} /> Punchlist
            </button>
          </div>
        </div>

        {/* CONTENT RENDERER */}
        {activeTab === "dashboard" && (
          <div className="animate-in fade-in slide-in-from-bottom-4">
            {(kpis?.sinPresupuesto || kpis?.sinProgramacion) && (
              <div className="mb-6 border-2 border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-4 font-mono text-xs font-bold uppercase text-[var(--status-warning)] flex items-center gap-2">
                <AlertOctagon size={16} />
                {kpis?.sinPresupuesto && kpis?.sinProgramacion
                  ? "Este proyecto no tiene presupuesto ni Carta Gantt cargados — los KPIs se mostrarán en 0 hasta que se carguen."
                  : kpis?.sinPresupuesto
                    ? "Este proyecto no tiene presupuesto (partidas) cargado — el avance real y el costo se mostrarán en 0."
                    : "Este proyecto no tiene Carta Gantt cargada — no hay curva de avance planeado con la cual comparar."}
              </div>
            )}
            {/* ── BENTO GRID KPIs (EVM) BRUTALIST ── */}
            <div className="grid grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4 gap-6 mb-8">
              
              {/* Main KPI: Avance Real */}
              <div className="@xl:col-span-2 min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between relative">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-3 h-3 bg-[var(--primary)] animate-pulse" />
                    <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)]">Progreso Físico Acumulado</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-6xl @md:text-7xl font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">
                      {realActual}%
                    </span>
                    <span className="text-sm font-mono font-bold text-[var(--text-muted)] uppercase">
                      / {planeadoActual}% PROYECTADO
                    </span>
                  </div>
                </div>
                
                <div className="mt-8 flex items-center gap-4">
                  <div className="flex-1 h-4 bg-[var(--border-subtle)] border border-[var(--text-primary)] relative">
                    <div 
                      style={{ width: `${realActual}%` }}
                      className={cn("absolute top-0 left-0 h-full border-r border-[var(--text-primary)]", realActual >= planeadoActual ? "bg-[var(--status-success)]" : "bg-[var(--status-error)]")}
                    />
                  </div>
                  <span className={cn("font-mono text-xs font-black uppercase shrink-0 whitespace-nowrap", realActual >= planeadoActual ? "text-[var(--status-success)]" : "text-[var(--status-error)]")}>
                    {realActual >= planeadoActual
                      ? `+${(realActual - planeadoActual).toFixed(1)}% ADELANTO`
                      : `${(planeadoActual - realActual).toFixed(1)}% ATRASADO`}
                  </span>
                </div>
              </div>

              {/* SPI */}
              <div className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-4 block" title="Schedule Performance Index">SPI (CRONOGRAMA)</span>
                  <span className={cn("text-6xl font-black font-mono tracking-tighter leading-none", Number(spi) >= 1 ? "text-[var(--status-success)]" : "text-[var(--status-error)]")}>
                    {spi}
                  </span>
                </div>
                <div className={cn("mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2", Number(spi) >= 1 ? "border-[var(--status-success)] text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]" : "border-[var(--status-error)] text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]")}>
                  {Number(spi) >= 1 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                  {Number(spi) >= 1 ? "A RITMO" : "ATRASO CRÍTICO"}
                </div>
              </div>

              {/* CPI */}
              <div className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-4 block" title="Cost Performance Index">CPI (COSTO)</span>
                  <span className={cn("text-6xl font-black font-mono tracking-tighter leading-none", Number(cpi) >= 1 ? "text-[var(--status-success)]" : "text-[var(--status-error)]")}>
                    {cpi}
                  </span>
                </div>
                <div className={cn("mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2", Number(cpi) >= 1 ? "border-[var(--status-success)] text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]" : "border-[var(--status-error)] text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]")}>
                  {Number(cpi) >= 1 ? <CheckCircle2 size={16} /> : <AlertOctagon size={16} />}
                  {Number(cpi) >= 1 ? "BAJO PPT" : "SOBRECOSTO"}
                </div>
              </div>
            </div>

            {/* ── CHARTS & PARTIDAS GRID ── */}
            <div className="grid grid-cols-1 @5xl:grid-cols-3 gap-6">
              
              {/* Curva S Chart */}
              <div className="@5xl:col-span-2 min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4 @md:p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8 border-b-2 border-[var(--text-primary)] pb-4">
                  <div>
                    <h3 className="text-xl font-black font-mono uppercase text-[var(--text-primary)]">CURVA S (EVM)</h3>
                    <p className="text-[10px] font-mono text-[var(--text-muted)] font-bold uppercase tracking-widest mt-1">PROGRESO ACUMULADO VS PROYECTADO</p>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border border-[var(--text-primary)] bg-[var(--border-subtle)]" />
                      <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-secondary)]">PLANEADO</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border border-[var(--text-primary)] bg-[var(--primary)]" />
                      <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-secondary)]">REAL</span>
                    </div>
                  </div>
                </div>
                
                <div className="h-[300px] @xl:h-[400px] w-full">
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
                      {curveData.some((p) => p.real != null) && (
                        <ReferenceLine
                          x={curveData.find((p) => p.real != null)?.semana}
                          stroke="#F97316"
                          strokeDasharray="3 3"
                          strokeWidth={2}
                        />
                      )}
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
              <div className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4 @md:p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col min-w-0">
                <h3 className="text-xl font-black font-mono uppercase text-[var(--text-primary)]">MACRO PARTIDAS</h3>
                <p className="text-[10px] font-mono text-[var(--text-muted)] font-bold uppercase tracking-widest mt-1 mb-6 border-b-2 border-[var(--text-primary)] pb-4">DESGLOSE DE AVANCE</p>
                
                <div className="flex-1 space-y-6 overflow-y-auto">
                  {partidasData.length === 0 && (
                    <p className="font-mono text-xs text-[var(--text-muted)] uppercase text-center py-8">
                      Sin partidas de presupuesto cargadas.
                    </p>
                  )}
                  {partidasData.map((partida) => (
                    <div key={partida.id} className="group">
                      <div className="flex justify-between items-end gap-3 mb-2">
                        <div className="min-w-0">
                          <h4 className="font-mono text-xs font-black uppercase text-[var(--text-primary)] break-words">{partida.nombre}</h4>
                          <span className="font-mono text-[10px] font-bold text-[var(--text-muted)] uppercase">PESO: {partida.peso}%</span>
                        </div>
                        <span className="text-lg font-black font-mono text-[var(--text-primary)] shrink-0 tabular-nums">{partida.avance}%</span>
                      </div>
                      <div className="h-4 w-full bg-[var(--bg-base)] border border-[var(--text-primary)] relative">
                        <div 
                          style={{ width: `${partida.avance}%` }}
                          className={cn(
                            "absolute top-0 left-0 h-full border-r border-[var(--text-primary)]",
                            partida.estado === "success" ? "bg-[var(--status-success)]" :
                            partida.estado === "warning" ? "bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]" : "bg-[var(--status-error)]"
                          )}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <Link
                  href={`/dashboard/proyectos/${projectId}/presupuesto`}
                  className="w-full mt-8 py-4 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] font-mono font-black uppercase text-xs hover:bg-[var(--bg-base)] transition-colors flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                >
                  VER PRESUPUESTO COMPLETO <ChevronRight size={16} />
                </Link>
              </div>

            </div>
          </div>
        )}

        {/* RDO TAB — redirige al Parte Diario real (con persistencia a Firestore).
            El formulario DailyLogForm que vivía aquí antes no guardaba nada
            (solo mostraba un alert()) y duplicaba el Libro de Obra real que
            existe en ejecucion/parte-diario. Ver auditoría "OBRAPRO Enterprise
            OS" (2026-09-30). */}
        {activeTab === "rdo" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 pt-4">
            <div className="w-full max-w-lg mx-auto bg-[var(--bg-surface)] border border-[var(--text-primary)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-6 @md:p-8 text-center space-y-4">
              <BookOpen size={40} className="mx-auto text-[var(--text-primary)]" />
              <h3 className="font-mono font-black text-lg uppercase text-[var(--text-primary)]">
                Libro de Obra (RDO)
              </h3>
              <p className="font-mono text-xs text-[var(--text-secondary)] uppercase tracking-wide">
                El registro diario de obra se gestiona en el módulo Parte Diario,
                con dotación, avance y clima conectados a presupuesto en tiempo real.
              </p>
              <Link
                href={`/dashboard/proyectos/${projectId}/ejecucion/parte-diario`}
                className="inline-flex items-center justify-center gap-2 w-full px-6 py-4 bg-[var(--primary)] text-[var(--bg-surface)] font-mono font-black uppercase tracking-widest text-sm hover:bg-[var(--status-warning)] transition-colors border border-[var(--text-primary)] shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                Ir al Parte Diario <ChevronRight size={16} />
              </Link>
            </div>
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
