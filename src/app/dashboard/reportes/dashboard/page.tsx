"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import type { Trabajador } from "@/types/rrhh";
import type { Subcontrato } from "@/types/subcontratos";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { BarChart3, TrendingUp, Users, AlertTriangle, FileWarning, Clock } from "lucide-react";

interface ProyectoDashboard {
  id: string;
  nombre: string;
  tipo?: string;
  cliente?: string;
  estado?: string;
  presupuesto?: number;
  presupuestoTotal?: number;
  avance?: number;
  avanceFisico?: number;
  fechaTermino?: string;
}

const formatCLP = (amount: number) => {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

const formatDate = (dateStr: string) => {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr + "T00:00:00").toLocaleDateString("es-CL");
  } catch {
    return dateStr;
  }
};

const isUpcoming = (dateStr: string) => {
  if (!dateStr) return false;
  try {
    const d = new Date(dateStr + "T00:00:00");
    const now = new Date();
    const diffTime = d.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  } catch {
    return false;
  }
};

export default function DashboardReportesPage() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const [loading, setLoading] = useState(true);

  const [proyectos, setProyectos] = useState<ProyectoDashboard[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);

  useEffect(() => {
    if (!sesion?.organizationId || isAnonymous) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const orgId = sesion.organizationId;

        const projectRepo = new ProjectRepository();
        const pData = await projectRepo.listByOrganization(orgId);

        const tData = await RRHHDocumentosRepository.listTrabajadores(orgId);

        const subcontratoRepo = new SubcontratoRepository();
        const sData = await subcontratoRepo.listByOrganizationFlat(orgId);

        setProyectos(pData as unknown as ProyectoDashboard[]);
        setTrabajadores(tData);
        setSubcontratos(sData);
      } catch (error) {
        console.error("Error al cargar los datos del dashboard", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [sesion?.organizationId, isAnonymous]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] flex justify-center items-center">
        <p className="text-[var(--text-muted)] animate-pulse font-medium">Cargando métricas corporativas...</p>
      </div>
    );
  }

  const activosProyectos = proyectos.filter((p) => (p.estado || "").toLowerCase() === "activo");
  const presuTotal = activosProyectos.reduce((acc, p) => acc + (Number(p.presupuestoTotal || p.presupuesto) || 0), 0);
  const trabActivos = trabajadores.filter((t) => (t.estado || "").toLowerCase() === "activo").length;
  const subVigentes = subcontratos.filter((s) => s.tieneF30AlDia && s.tieneF30_1AlDia).length;

  const alertSubcontratos = subcontratos.filter((s) => !s.tieneF30AlDia || !s.tieneF30_1AlDia);
  const alertProyectos = proyectos.filter(
    (p) => isUpcoming(p.fechaTermino || "") && (p.estado || "").toLowerCase() !== "terminado" && (p.estado || "").toLowerCase() !== "finalizado"
  );

  const getProyBadgeColor = (estado: string) => {
    const e = (estado || "").toLowerCase();
    if (e === "activo") return "text-emerald-600 bg-emerald-500/10 border-emerald-500/20";
    if (e === "pausado") return "text-amber-600 bg-amber-500/10 border-amber-500/20";
    if (e === "terminado") return "text-blue-600 bg-blue-500/10 border-blue-500/20";
    return "text-zinc-600 bg-zinc-500/10 border-zinc-500/20";
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] pb-24 pt-12">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12 flex flex-col gap-8">
        
        {/* Header Ethereal */}
        <div className="relative mb-6">
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-emerald-500/10 blur-[100px] pointer-events-none rounded-full" />
          
          <div className="flex items-center gap-3 mb-6 relative z-10">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-xl border bg-emerald-500/10 border-emerald-500/20">
              <BarChart3 size={16} className="text-emerald-500 relative z-10" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
              Inteligencia y Reportes
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-4 font-sora relative z-10">
            Centro de <span className="italic font-serif font-normal text-emerald-500">Reportes</span>
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed font-medium max-w-3xl relative z-10">
            Métricas consolidadas de la empresa en tiempo real.
          </p>
        </div>

        {/* KPIs BentoGrid */}
        <BentoGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <BentoGridItem>
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] h-full p-6 flex flex-col gap-4 border border-black/[0.03] dark:border-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <BarChart3 size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Proyectos Activos</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{activosProyectos.length}</p>
              </div>
            </div>
          </BentoGridItem>
          
          <BentoGridItem>
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] h-full p-6 flex flex-col gap-4 border border-black/[0.03] dark:border-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <TrendingUp size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Ppto. Comprometido</p>
                </div>
                <p className="text-3xl lg:text-4xl font-black text-blue-600 dark:text-blue-400 mt-auto tracking-tighter">{formatCLP(presuTotal)}</p>
              </div>
            </div>
          </BentoGridItem>

          <BentoGridItem>
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] h-full p-6 flex flex-col gap-4 border border-black/[0.03] dark:border-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <Users size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Trabajadores Activos</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{trabActivos}</p>
              </div>
            </div>
          </BentoGridItem>

          <BentoGridItem>
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] h-full p-6 flex flex-col gap-4 border border-black/[0.03] dark:border-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
                    <FileWarning size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Subcontratos Vigentes</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{subVigentes}</p>
              </div>
            </div>
          </BentoGridItem>
        </BentoGrid>

        {/* Data Tables Bento */}
        <BentoGrid className="grid-cols-1 lg:grid-cols-3">
          
          {/* Proyectos Table */}
          <BentoGridItem className="lg:col-span-3">
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm flex flex-col">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-black/[0.03] dark:border-white/[0.02]">
                <div className="p-6 border-b border-[var(--border-subtle)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Estado de Proyectos</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        <th className="p-4 text-[13px] font-bold text-[var(--text-secondary)]">Nombre</th>
                        <th className="p-4 text-[13px] font-bold text-[var(--text-secondary)]">Tipo</th>
                        <th className="p-4 text-[13px] font-bold text-[var(--text-secondary)]">Cliente</th>
                        <th className="p-4 text-[13px] font-bold text-[var(--text-secondary)]">Presupuesto</th>
                        <th className="p-4 text-[13px] font-bold text-[var(--text-secondary)] min-w-[150px]">Avance %</th>
                        <th className="p-4 text-[13px] font-bold text-[var(--text-secondary)]">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proyectos.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-[var(--text-muted)] font-medium text-sm">No hay proyectos registrados</td>
                        </tr>
                      ) : (
                        proyectos.map((p) => {
                          const avance = Number(p.avance || p.avanceFisico || 0);
                          return (
                            <tr key={p.id} className="border-b border-[var(--border-subtle)] last:border-none hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                              <td className="p-4 text-[13px] font-bold text-[var(--text-primary)]">{p.nombre}</td>
                              <td className="p-4 text-[13px] font-medium text-[var(--text-secondary)]">{p.tipo || "N/A"}</td>
                              <td className="p-4 text-[13px] font-medium text-[var(--text-primary)]">{p.cliente || "N/A"}</td>
                              <td className="p-4 text-[13px] font-bold text-[var(--text-primary)]">{formatCLP(p.presupuestoTotal || p.presupuesto || 0)}</td>
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex-1 h-1.5 bg-[var(--bg-elevated)] rounded-full overflow-hidden">
                                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${avance}%` }} />
                                  </div>
                                  <span className="text-[12px] font-bold text-[var(--text-secondary)] min-w-[30px] text-right">{avance}%</span>
                                </div>
                              </td>
                              <td className="p-4">
                                <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${getProyBadgeColor(p.estado || "")}`}>
                                  {p.estado || "Desconocido"}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </BentoGridItem>

          {/* Fuerza Laboral Table */}
          <BentoGridItem className="lg:col-span-2">
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm flex flex-col h-full">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-black/[0.03] dark:border-white/[0.02] h-full flex flex-col">
                <div className="p-6 border-b border-[var(--border-subtle)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Fuerza Laboral (Top 10)</h2>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        <th className="p-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Nombre</th>
                        <th className="p-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Cargo</th>
                        <th className="p-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider text-right">Sueldo Base</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trabajadores.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-8 text-center text-[var(--text-muted)] font-medium text-sm">No hay trabajadores</td>
                        </tr>
                      ) : (
                        trabajadores.slice(0, 10).map((t) => (
                          <tr key={t.id} className="border-b border-[var(--border-subtle)] last:border-none hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                            <td className="p-4">
                              <div className="text-[13px] font-bold text-[var(--text-primary)]">{`${t.nombres} ${t.apellidos}`.trim()}</div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{t.rut || "N/A"}</div>
                            </td>
                            <td className="p-4 text-[13px] font-medium text-[var(--text-secondary)]">{t.cargoId || "N/A"}</td>
                            <td className="p-4 text-[13px] font-bold text-[var(--text-primary)] text-right">{formatCLP(t.sueldoBase)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </BentoGridItem>

          {/* Alertas */}
          <BentoGridItem className="lg:col-span-1">
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm flex flex-col h-full">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-black/[0.03] dark:border-white/[0.02] h-full flex flex-col">
                <div className="p-6 border-b border-[var(--border-subtle)] flex items-center gap-3">
                  <AlertTriangle size={20} className="text-amber-500" />
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Alertas Activas</h2>
                </div>
                <div className="p-4 flex flex-col gap-3 flex-1 bg-zinc-50/50 dark:bg-zinc-900/50">
                  {alertSubcontratos.length === 0 && alertProyectos.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-emerald-600 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                      <Clock size={24} className="mb-2 opacity-50" />
                      <p className="text-sm font-bold">Todo en orden</p>
                      <p className="text-xs mt-1 opacity-70">No hay alertas financieras u operativas pendientes.</p>
                    </div>
                  ) : (
                    <>
                      {alertSubcontratos.map((s) => (
                        <div key={s.id} className="p-4 bg-white dark:bg-zinc-800 rounded-xl border border-rose-500/20 shadow-sm relative overflow-hidden group">
                          <div className="absolute top-0 left-0 w-1 h-full bg-rose-500" />
                          <p className="text-[12px] font-black uppercase text-rose-600 mb-1">Subcontrato Riesgoso</p>
                          <p className="text-[13px] text-[var(--text-primary)] font-medium leading-relaxed">
                            <span className="font-bold">{s.razonSocial}</span> tiene F30/F30-1 vencido. Riesgo de Responsabilidad Solidaria (Ley 20.123).
                          </p>
                        </div>
                      ))}

                      {alertProyectos.map((p) => (
                        <div key={p.id} className="p-4 bg-white dark:bg-zinc-800 rounded-xl border border-amber-500/20 shadow-sm relative overflow-hidden group">
                          <div className="absolute top-0 left-0 w-1 h-full bg-amber-500" />
                          <p className="text-[12px] font-black uppercase text-amber-600 mb-1">Cierre Próximo</p>
                          <p className="text-[13px] text-[var(--text-primary)] font-medium leading-relaxed">
                            <span className="font-bold">{p.nombre}</span> finaliza el {formatDate(p.fechaTermino || "")}.
                          </p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          </BentoGridItem>

        </BentoGrid>
      </div>
    </div>
  );
}
