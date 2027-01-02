"use client";

import React, { useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertOctagon,
  ChevronRight,
  BookOpen,
  FileText,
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
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel, B2BButton, B2BErrorState } from "@/components/b2b";
import { EvmIndiceKpiCard } from "@/components/obra/EvmIndiceKpiCard";
import { MacroPartidasCard } from "@/components/obra/MacroPartidasCard";
import { MobileFieldNav } from "@/components/obra/MobileFieldNav";
import { QuickObservation } from "@/components/obra/QuickObservation";
import { evmService, EVMKpis } from "@/lib/services/evmService";
import { leerDesviacionEVM } from "@/lib/domain/proyectos/desviacionEVM";
import { formatCLP } from "@/lib/formato";
import { useAuth } from "@/contexts/AuthContext";
import { TablaAdicionalesObra } from "@/components/proyectos/TablaAdicionalesObra";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { precioContratoEnCLP, type UFDelDia } from "@/lib/domain/proyectos/fichaObra";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";

export default function EjecucionFisicaPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params?.id as string;
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<EVMKpis | null>(null);
  // Si el cálculo falla NO se muestran cifras en 0: se parecería a «sin avance».
  const [errorKpis, setErrorKpis] = useState(false);
  const [intentoKpis, setIntentoKpis] = useState(0);
  // Precio de contrato en pesos (base de «Contrato vigente» con adicionales).
  // null = sin precio o sin UF confiable → la tabla muestra «—».
  const [contratoBase, setContratoBase] = useState<number | null>(null);
  const { sesion, loading: cargandoSesion } = useAuth();
  const organizationId = sesion?.organizationId;
  const puedeAprobar =
    sesion?.rolTenancy === "owner" ||
    (Boolean(sesion?.rolAplicacion) &&
      ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"].includes(sesion?.rolAplicacion as string));

  // Tab state: 'dashboard', 'rdo', 'punchlist'
  const [activeTab, setActiveTab] = useState(searchParams?.get("tab") || "dashboard");

  // Update tab if URL changes
  useEffect(() => {
    const tab = searchParams?.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  // Carga de KPIs reales (EV/AC/SPI/CPI, Curva S y Macro Partidas) — ver evmService.
  // Reemplaza los datos ficticios que tenía este dashboard antes de la auditoría
  // "OBRAPRO Enterprise OS" (2026-09-30).
  useEffect(() => {
    if (!projectId || cargandoSesion) return;
    let cancelado = false;
    setLoading(true);
    setErrorKpis(false);
    evmService
      .calcularKpis(projectId, organizationId)
      .then((data) => {
        if (!cancelado) setKpis(data);
      })
      .catch((err) => {
        console.error("Error calculando KPIs de ejecución:", err);
        if (!cancelado) {
          setKpis(null);
          setErrorKpis(true);
        }
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [projectId, organizationId, cargandoSesion, intentoKpis]);

  // Los adicionales se pactan sobre el precio de contrato, no sobre el costo
  // directo de las partidas (`kpis.presupuestoTotal`): esa base subestimaba el
  // contrato vigente en GG, utilidad e IVA.
  useEffect(() => {
    if (!projectId) return;
    let cancelado = false;
    (async () => {
      try {
        const p = await new ProjectRepository().getById(projectId);
        if (!p) {
          if (!cancelado) setContratoBase(null);
          return;
        }
        const v = vistaProyecto({ ...(p as unknown as Record<string, unknown>), id: projectId });
        let uf: UFDelDia | null = null;
        if (v.moneda === "UF") {
          try {
            uf = await obtenerIndicadoresChile();
          } catch {
            uf = null;
          }
        }
        if (!cancelado) setContratoBase(precioContratoEnCLP(v.moneda, v.presupuesto, uf));
      } catch (err) {
        console.error("Error leyendo el precio de contrato de la obra:", err);
        if (!cancelado) setContratoBase(null);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [projectId]);

  const planeadoActual = kpis?.avancePlaneado ?? 0;
  const realActual = kpis?.avanceReal ?? 0;
  const lecturaEVM = kpis ? leerDesviacionEVM(kpis) : undefined;
  // Adelanto o atraso: solo con las partidas que están en el programa.
  const hayPlan = planeadoActual > 0;
  const diferencia = (kpis?.avanceRealProgramado ?? 0) - planeadoActual;
  const tonoAvance = !hayPlan
    ? "text-[var(--text-muted)]"
    : diferencia < 0
      ? "text-[var(--status-error)]"
      : lecturaEVM?.spi.estado === "parcial"
        ? "text-[var(--status-warning)]"
        : "text-[var(--status-success)]";
  // Lo que queda fuera de los índices se dice siempre: un número favorable sin esto engaña.
  const fueraDeLosIndices = kpis && !kpis.sinPresupuesto
    ? [
        kpis.programaSinEnlazar &&
          "Ninguna tarea de la Carta Gantt está enlazada a una partida con monto, así que no se puede calcular el SPI. En Programación, abre cada tarea y elige su partida del presupuesto.",
        !kpis.sinProgramacion && !kpis.programaSinEnlazar && kpis.montoSinProgramar >= 1 &&
          `${formatCLP(kpis.montoSinProgramar)} del presupuesto no tiene tarea en la Carta Gantt: queda fuera del SPI y de la curva S.`,
        !kpis.programaSinEnlazar && kpis.tareasSinPartida > 0 &&
          `${kpis.tareasSinPartida} tarea(s) del Gantt sin partida: no tienen monto y no pesan en lo planificado.`,
        kpis.costoSinPartida !== null && kpis.costoSinPartida >= 1 &&
          `${formatCLP(kpis.costoSinPartida)} de costo directo sin partida asignada: está incluido en el CPI.`,
        kpis.costoSinPartida === null &&
          "Tu rol no ve el libro de costos de la obra: no se calcula el CPI porque el costo estaría incompleto.",
      ].filter((t): t is string => typeof t === "string")
    : [];
  const curveData = kpis?.curvaS.map((p) => ({
    semana: p.fecha,
    planeado: p.planeado,
    real: p.real,
  })) ?? [];
  const partidasData = kpis?.macroPartidas ?? [];

  if (loading) {
    return (
      <div className="min-h-[50dvh] py-24 px-4 bg-[var(--bg-base)] flex justify-center items-center">
        <div className="text-cuerpo text-[var(--text-muted)] text-center" role="status">
          Cargando módulo terreno...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[var(--bg-elevated)] pb-24 font-sans selection:bg-[var(--primary)] selection:text-[var(--bg-surface)]">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        
        {/* HEADER */}
        <EncabezadoPagina
          seccion="Control de obra"
          icono={Activity}
          titulo="Avance físico"
          descripcion="Módulo de control en terreno y Earned Value Management (EVM). Alineado a estándares OGUC/LGUC."
          acciones={
            <div className="hidden md:flex gap-4 min-w-0 max-w-full overflow-x-auto">
              <B2BButton
                variant={activeTab === "dashboard" ? "primary" : "outline"}
                onClick={() => setActiveTab("dashboard")}
              >
                <BarChart3 size={16} className="mr-1" /> Dashboards EVM
              </B2BButton>
              <B2BButton
                variant={activeTab === "rdo" ? "primary" : "outline"}
                onClick={() => setActiveTab("rdo")}
              >
                <BookOpen size={16} className="mr-1" /> Libro de Obra (RDO)
              </B2BButton>
              <B2BButton
                variant={activeTab === "adicionales" ? "primary" : "outline"}
                onClick={() => setActiveTab("adicionales")}
              >
                <FileText size={16} className="mr-1" /> Adicionales
              </B2BButton>
              <B2BButton
                variant={activeTab === "punchlist" ? "primary" : "outline"}
                onClick={() => setActiveTab("punchlist")}
              >
                <Camera size={16} className="mr-1" /> Punchlist
              </B2BButton>
            </div>
          }
        />

        {/* CONTENT RENDERER */}
        {activeTab === "dashboard" && errorKpis && (
          <div className="animate-in fade-in slide-in-from-bottom-4">
            <B2BErrorState mensaje="No se pudo calcular el avance. Reintenta." />
            <B2BButton variant="outline" onClick={() => setIntentoKpis((n) => n + 1)}>
              Reintentar
            </B2BButton>
          </div>
        )}

        {activeTab === "dashboard" && !errorKpis && (
          <div className="animate-in fade-in slide-in-from-bottom-4">
            {(kpis?.sinPresupuesto || kpis?.sinProgramacion) && (
              <div className="mb-6 border-2 border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-4 font-mono text-caption font-bold uppercase text-[var(--status-warning)] flex items-center gap-2">
                <AlertOctagon size={16} />
                {kpis?.sinPresupuesto && kpis?.sinProgramacion
                  ? "Este proyecto no tiene presupuesto ni Carta Gantt cargados — los KPIs se mostrarán en 0 hasta que se carguen."
                  : kpis?.sinPresupuesto
                    ? "Este proyecto no tiene presupuesto (partidas) cargado — el avance real y el costo se mostrarán en 0."
                    : "Este proyecto no tiene Carta Gantt cargada — no hay curva de avance planeado con la cual comparar."}
              </div>
            )}
            {fueraDeLosIndices.length > 0 && (
              <ul className="mb-6 space-y-2 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-caption text-[var(--text-secondary)]">
                {fueraDeLosIndices.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {/* ── BENTO GRID KPIs (EVM) BRUTALIST ── */}
            <div className="grid grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4 gap-6 mb-8">
              
              {/* Main KPI: Avance Real */}
              <B2BPanel relleno="amplio" className="@xl:col-span-2 min-w-0  flex flex-col justify-between relative">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-3 h-3 bg-[var(--primary)]" />
                    <span className="font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">Progreso Físico Acumulado</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-titulo @md:text-titulo font-black font-mono tracking-tighter text-[var(--text-primary)] leading-none">
                      {realActual}%
                    </span>
                    <span className="text-cuerpo font-mono font-bold text-[var(--text-muted)] uppercase">
                      / {planeadoActual}% PROYECTADO
                    </span>
                  </div>
                </div>
                
                <div className="mt-8 flex items-center gap-4">
                  <div className="flex-1 h-4 bg-[var(--border-subtle)] border border-[var(--text-primary)] relative">
                    <div 
                      style={{ width: `${realActual}%` }}
                      className={cn("absolute top-0 left-0 h-full border-r border-[var(--text-primary)]", "bg-current", tonoAvance)}
                    />
                  </div>
                  <span className={cn("font-mono text-caption font-black uppercase shrink-0 whitespace-nowrap", tonoAvance)}>
                    {!hayPlan
                      ? realActual > 0 ? "Sin programa a la fecha" : "Sin avance registrado"
                      : diferencia >= 0
                        ? `+${diferencia.toFixed(1)}% ADELANTO`
                        : `${Math.abs(diferencia).toFixed(1)}% ATRASADO`}
                  </span>
                </div>
              </B2BPanel>

              {/* SPI */}
              <EvmIndiceKpiCard
                titulo="SPI (cronograma)"
                subtitulo="Schedule Performance Index"
                lectura={lecturaEVM?.spi}
                esSpi
              />

              {/* CPI */}
              <EvmIndiceKpiCard
                titulo="CPI (costo)"
                subtitulo="Cost Performance Index"
                lectura={lecturaEVM?.cpi}
              />
            </div>

            {/* ── CHARTS & PARTIDAS GRID ── */}
            <div className="grid grid-cols-1 @5xl:grid-cols-3 gap-6">
              
              {/* Curva S Chart */}
              <B2BPanel relleno="amplio" className="@5xl:col-span-2 min-w-0 ">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8 border-b-2 border-[var(--text-primary)] pb-4">
                  <div>
                    <h3 className="text-titulo font-black font-mono uppercase text-[var(--text-primary)]">Curva S (EVM)</h3>
                    <p className="text-caption font-mono text-[var(--text-muted)] font-bold uppercase tracking-widest mt-2">Progreso acumulado vs proyectado</p>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border border-[var(--text-primary)] bg-[var(--border-subtle)]" />
                      <span className="font-mono text-caption font-bold uppercase text-[var(--text-secondary)]">Planeado</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border border-[var(--text-primary)] bg-[var(--primary)]" />
                      <span className="font-mono text-caption font-bold uppercase text-[var(--text-secondary)]">Real</span>
                    </div>
                  </div>
                </div>
                
                <div className="h-[300px] @xl:h-[400px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={curveData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                      <XAxis 
                        dataKey="semana" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', fill: 'var(--text-muted)' }}
                        dy={10}
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold', fill: 'var(--text-muted)' }}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'var(--bg-surface)', 
                          color: 'var(--text-primary)',
                          border: '2px solid var(--text-primary)',
                          borderRadius: '0px',
                          fontFamily: 'monospace',
                          fontSize: '12px',
                          fontWeight: 900,
                          textTransform: 'uppercase'
                        }}
                      />
                      {curveData.some((p) => p.real != null) && (
                        <ReferenceLine
                          x={curveData.find((p) => p.real != null)?.semana}
                          stroke="var(--primary)"
                          strokeDasharray="3 3"
                          strokeWidth={2}
                        />
                      )}
                      <Area 
                        type="step" 
                        dataKey="planeado" 
                        stroke="var(--text-muted)" 
                        strokeWidth={2}
                        fillOpacity={0.2} 
                        fill="var(--text-muted)" 
                        name="PLANEADO"
                      />
                      <Area 
                        type="step" 
                        dataKey="real" 
                        stroke="var(--text-primary)" 
                        strokeWidth={3}
                        fillOpacity={0.1} 
                        fill="var(--primary)" 
                        name="REAL"
                        activeDot={{ r: 6, fill: 'var(--primary)', stroke: 'var(--text-primary)', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </B2BPanel>

              {/* Breakdown Partidas */}
              <MacroPartidasCard projectId={projectId} partidas={partidasData} />

            </div>

            {/* Adicionales de obra pactados con el mandante */}
            <div className="mt-8">
              <TablaAdicionalesObra
                proyectoId={projectId}
                presupuestoBaseTotal={contratoBase}
                puedeAprobar={puedeAprobar}
              />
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
            <B2BPanel relleno="amplio" className="w-full max-w-lg mx-auto border border-[var(--text-primary)]  text-center space-y-4">
              <BookOpen size={40} className="mx-auto text-[var(--text-primary)]" />
              <h3 className="font-mono font-black text-titulo uppercase text-[var(--text-primary)]">
                Libro de Obra (RDO)
              </h3>
              <p className="font-mono text-caption text-[var(--text-secondary)] uppercase tracking-wide">
                El registro diario de obra se gestiona en el módulo Parte Diario,
                con dotación, avance y clima conectados a presupuesto en tiempo real.
              </p>
              <Link
                href={`/dashboard/proyectos/${projectId}/ejecucion/parte-diario`}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-6 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
              >
                Ir al Parte Diario <ChevronRight size={16} />
              </Link>
            </B2BPanel>
          </div>
        )}

        {/* ADICIONALES TAB */}
        {activeTab === "adicionales" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 pt-4">
            <TablaAdicionalesObra
              proyectoId={projectId}
              presupuestoBaseTotal={contratoBase}
              puedeAprobar={puedeAprobar}
            />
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
