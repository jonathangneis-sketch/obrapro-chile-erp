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
      <div className="min-h-screen bg-[var(--bg-base)] dark:bg-[var(--ink)] flex justify-center items-center">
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
    if (e === "activo") return "text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]";
    if (e === "pausado") return "text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]";
    if (e === "terminado") return "text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]";
    return "text-[var(--text-secondary)] bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]";
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] dark:bg-[var(--ink)] pb-24 pt-12">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12 flex flex-col gap-8">
        
        {/* Header Ethereal */}
        <div className="relative mb-6">
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] blur-[100px] pointer-events-none rounded-full" />
          
          <div className="flex items-center gap-3 mb-6 relative z-10">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-xl border bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]">
              <BarChart3 size={16} className="text-[var(--status-success)] relative z-10" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
              Inteligencia y Reportes
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-4 font-sora relative z-10">
            Centro de <span className="italic font-serif font-normal text-[var(--status-success)]">Reportes</span>
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed font-medium max-w-3xl relative z-10">
            Métricas consolidadas de la empresa en tiempo real.
          </p>
        </div>

        {/* KPIs BentoGrid */}
        <BentoGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-6 flex flex-col gap-4 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center">
                    <BarChart3 size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Proyectos Activos</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{activosProyectos.length}</p>
              </div>
            </div>
          </BentoGridItem>
          
          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-6 flex flex-col gap-4 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center">
                    <TrendingUp size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Ppto. Comprometido</p>
                </div>
                <p className="text-3xl lg:text-4xl font-black text-[var(--status-info)] mt-auto tracking-tighter">{formatCLP(presuTotal)}</p>
              </div>
            </div>
          </BentoGridItem>

          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-6 flex flex-col gap-4 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
                    <Users size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight">Trabajadores Activos</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{trabActivos}</p>
              </div>
            </div>
          </BentoGridItem>

          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-6 flex flex-col gap-4 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] flex items-center justify-center">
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
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm flex flex-col">
              <div className="bg-[var(--bg-surface)] rounded-none overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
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
                            <tr key={p.id} className="border-b border-[var(--border-subtle)] last:border-none hover:bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] transition-colors">
                              <td className="p-4 text-[13px] font-bold text-[var(--text-primary)]">{p.nombre}</td>
                              <td className="p-4 text-[13px] font-medium text-[var(--text-secondary)]">{p.tipo || "N/A"}</td>
                              <td className="p-4 text-[13px] font-medium text-[var(--text-primary)]">{p.cliente || "N/A"}</td>
                              <td className="p-4 text-[13px] font-bold text-[var(--text-primary)]">{formatCLP(p.presupuestoTotal || p.presupuesto || 0)}</td>
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex-1 h-1.5 bg-[var(--bg-elevated)] rounded-full overflow-hidden">
                                    <div className="h-full bg-[var(--status-info)] rounded-full" style={{ width: `${avance}%` }} />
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
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm flex flex-col h-full">
              <div className="bg-[var(--bg-surface)] rounded-none overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] h-full flex flex-col">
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
                          <tr key={t.id} className="border-b border-[var(--border-subtle)] last:border-none hover:bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] transition-colors">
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
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm flex flex-col h-full">
              <div className="bg-[var(--bg-surface)] rounded-none overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] h-full flex flex-col">
                <div className="p-6 border-b border-[var(--border-subtle)] flex items-center gap-3">
                  <AlertTriangle size={20} className="text-[var(--status-warning)]" />
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Alertas Activas</h2>
                </div>
                <div className="p-4 flex flex-col gap-3 flex-1 bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)]">
                  {alertSubcontratos.length === 0 && alertProyectos.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_10%,transparent)] rounded-xl">
                      <Clock size={24} className="mb-2 opacity-50" />
                      <p className="text-sm font-bold">Todo en orden</p>
                      <p className="text-xs mt-1 opacity-70">No hay alertas financieras u operativas pendientes.</p>
                    </div>
                  ) : (
                    <>
                      {alertSubcontratos.map((s) => (
                        <div key={s.id} className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] shadow-sm relative overflow-hidden group">
                          <div className="absolute top-0 left-0 w-1 h-full bg-[var(--status-error)]" />
                          <p className="text-[12px] font-black uppercase text-[var(--status-error)] mb-1">Subcontrato Riesgoso</p>
                          <p className="text-[13px] text-[var(--text-primary)] font-medium leading-relaxed">
                            <span className="font-bold">{s.razonSocial}</span> tiene F30/F30-1 vencido. Riesgo de Responsabilidad Solidaria (Ley 20.123).
                          </p>
                        </div>
                      ))}

                      {alertProyectos.map((p) => (
                        <div key={p.id} className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm relative overflow-hidden group">
                          <div className="absolute top-0 left-0 w-1 h-full bg-[var(--status-warning)]" />
                          <p className="text-[12px] font-black uppercase text-[var(--status-warning)] mb-1">Cierre Próximo</p>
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
