"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import type { Trabajador } from "@/types/rrhh";
import type { Subcontrato } from "@/types/subcontratos";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { BarChart3, TrendingUp, Users, AlertTriangle, FileWarning, Clock } from "lucide-react";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { diasHastaFecha, esFechaVencida, formatFechaCL } from "@/lib/utils/fechaChile";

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

/** Estados en que el proyecto ya cerró: no generan alerta de cierre. */
const ESTADOS_CERRADOS = ["terminado", "finalizado", "historico", "histórico", "cerrado"];
const esCerrado = (estado?: string) => ESTADOS_CERRADOS.includes((estado || "").toLowerCase());

/**
 * Un subcontrato está al día si tiene F30 y F30-1 Y el F30 no está vencido por
 * fecha. Antes solo se miraban los booleanos: un F30 marcado "al día" que vencía
 * el mes pasado nunca generaba la alerta de Responsabilidad Solidaria.
 */
const f30AlDia = (s: Subcontrato) =>
  !!s.tieneF30AlDia && !!s.tieneF30_1AlDia && !esFechaVencida(s.vencimientoF30);

const clampAvance = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? Math.round(n) : 0));

export default function DashboardReportesPage() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  // Fuentes que no se pudieron leer (p. ej. RRHH sin permiso): se avisa en vez de
  // mostrar "0 trabajadores" como si fuera un dato.
  const [fuentesFallidas, setFuentesFallidas] = useState<string[]>([]);
  const [reintento, setReintento] = useState(0);

  const [proyectos, setProyectos] = useState<ProyectoDashboard[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);

  const orgId = sesion?.organizationId;
  const rol = sesion?.rolAplicacion;
  // Los sueldos individuales son dato de RRHH: solo quien tiene acceso al módulo
  // los ve (mismo criterio que el menú y las reglas de `trabajadores`).
  const puedeVerRRHH = !!rol && (PERMISSIONS.rrhh as string[]).includes(rol);

  useEffect(() => {
    // Antes: sin organización (o sesión anónima) el efecto salía sin apagar
    // `loading` y la pantalla quedaba "Cargando..." para siempre.
    if (authLoading) return;
    if (!orgId || isAnonymous) {
      setLoading(false);
      return;
    }

    let cancelado = false;
    const fetchData = async () => {
      setLoading(true);
      setErrorCarga(null);
      const fallidas: string[] = [];
      try {
        const [pRes, tRes, sRes] = await Promise.allSettled([
          new ProjectRepository().listByOrganization(orgId),
          puedeVerRRHH ? RRHHDocumentosRepository.listTrabajadores(orgId) : Promise.resolve([] as Trabajador[]),
          new SubcontratoRepository().listByOrganizationFlat(orgId),
        ]);
        if (cancelado) return;

        if (pRes.status === "rejected") {
          console.error("Dashboard: proyectos", pRes.reason);
          setErrorCarga("No se pudieron cargar los proyectos de la organización.");
          return;
        }
        setProyectos(pRes.value as unknown as ProyectoDashboard[]);

        if (tRes.status === "fulfilled") setTrabajadores(tRes.value);
        else {
          console.error("Dashboard: trabajadores", tRes.reason);
          fallidas.push("trabajadores");
        }
        if (sRes.status === "fulfilled") setSubcontratos(sRes.value);
        else {
          console.error("Dashboard: subcontratos", sRes.reason);
          fallidas.push("subcontratos");
        }
        setFuentesFallidas(fallidas);
      } finally {
        if (!cancelado) setLoading(false);
      }
    };

    fetchData();
    return () => {
      cancelado = true;
    };
  }, [orgId, isAnonymous, authLoading, puedeVerRRHH, reintento]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[50dvh] py-24 bg-[var(--bg-base)] flex justify-center items-center px-6">
        <p className="text-[var(--text-muted)] animate-pulse font-medium">Cargando métricas corporativas...</p>
      </div>
    );
  }

  if (!orgId || isAnonymous) {
    return (
      <div className="min-h-[50dvh] py-24 bg-[var(--bg-base)] flex justify-center items-center px-6">
        <p className="text-[var(--text-secondary)] font-medium text-center max-w-md">
          {isAnonymous
            ? "Estás en una sesión de invitado. Inicia sesión con tu cuenta para ver las métricas de tu organización."
            : "Tu cuenta aún no está asociada a una organización, por eso no hay métricas que mostrar."}
        </p>
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="min-h-[50dvh] py-24 bg-[var(--bg-base)] flex flex-col gap-4 justify-center items-center px-6">
        <p role="alert" className="text-[var(--status-error)] font-medium text-center max-w-md">{errorCarga}</p>
        <button
          type="button"
          onClick={() => setReintento((n) => n + 1)}
          className="px-5 py-2 border border-[var(--text-primary)] text-[var(--text-primary)] text-sm font-bold hover:bg-[var(--bg-elevated)] transition-colors"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const activosProyectos = proyectos.filter((p) => (p.estado || "").toLowerCase() === "activo");
  const presuTotal = activosProyectos.reduce((acc, p) => acc + (Number(p.presupuestoTotal || p.presupuesto) || 0), 0);
  const trabActivos = trabajadores.filter((t) => (t.estado || "").toLowerCase() === "activo").length;
  const subVigentes = subcontratos.filter(f30AlDia).length;

  const alertSubcontratos = subcontratos.filter((s) => !f30AlDia(s));
  // Cierre en los próximos 30 días O ya vencido sin haberse cerrado el proyecto.
  const alertProyectos = proyectos.filter((p) => {
    if (esCerrado(p.estado)) return false;
    const dias = diasHastaFecha(p.fechaTermino);
    return dias !== null && dias <= 30;
  });

  const getProyBadgeColor = (estado: string) => {
    const e = (estado || "").toLowerCase();
    if (e === "activo") return "text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]";
    if (e === "pausado") return "text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]";
    if (esCerrado(estado)) return "text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]";
    return "text-[var(--text-secondary)] bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]";
  };

  return (
    <div className="min-h-full bg-[var(--bg-base)] pb-24 pt-8 @3xl:pt-12">
      <div className="max-w-[1400px] mx-auto px-4 @md:px-6 @4xl:px-12 flex flex-col gap-8">

        {fuentesFallidas.length > 0 && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] text-[var(--text-primary)] text-[13px] font-medium">
            <span className="min-w-0">
              No se pudieron cargar: {fuentesFallidas.join(", ")}. Las cifras de esas secciones pueden estar incompletas.
            </span>
            <button
              type="button"
              onClick={() => setReintento((n) => n + 1)}
              className="px-3 py-1 border border-[var(--text-primary)] text-[12px] font-bold hover:bg-[var(--bg-elevated)] transition-colors"
            >
              Reintentar
            </button>
          </div>
        )}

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
          <h1 className="text-4xl @3xl:text-5xl font-black tracking-tighter break-words leading-[1.1] text-[var(--text-primary)] mb-4 font-sora relative z-10">
            Centro de <span className="italic font-serif font-normal text-[var(--status-success)]">Reportes</span>
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed font-medium max-w-3xl relative z-10">
            Métricas consolidadas de la empresa en tiempo real.
          </p>
        </div>

        {/* KPIs BentoGrid */}
        <BentoGrid className="grid-cols-1 @md:grid-cols-2 @6xl:grid-cols-4">
          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-5 @md:p-6 flex flex-col gap-4 min-w-0 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center shrink-0">
                    <BarChart3 size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight min-w-0">Proyectos Activos</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{activosProyectos.length}</p>
              </div>
            </div>
          </BentoGridItem>
          
          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-5 @md:p-6 flex flex-col gap-4 min-w-0 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center shrink-0">
                    <TrendingUp size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight min-w-0">Ppto. Comprometido</p>
                </div>
                <p className="text-2xl @md:text-3xl @6xl:text-2xl font-black text-[var(--status-info)] mt-auto tracking-tighter whitespace-nowrap tabular-nums truncate" title={formatCLP(presuTotal)}>{formatCLP(presuTotal)}</p>
              </div>
            </div>
          </BentoGridItem>

          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-5 @md:p-6 flex flex-col gap-4 min-w-0 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center shrink-0">
                    <Users size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight min-w-0">Trabajadores Activos</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">
                  {puedeVerRRHH ? trabActivos : "—"}
                </p>
              </div>
            </div>
          </BentoGridItem>

          <BentoGridItem>
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none h-full transition-shadow duration-500 hover:shadow-xl">
              <div className="bg-[var(--bg-surface)] rounded-none h-full p-5 @md:p-6 flex flex-col gap-4 min-w-0 border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] flex items-center justify-center shrink-0">
                    <FileWarning size={20} />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] tracking-tight min-w-0">Subcontratos Vigentes</p>
                </div>
                <p className="text-4xl font-black text-[var(--text-primary)] mt-auto font-sora">{subVigentes}</p>
              </div>
            </div>
          </BentoGridItem>
        </BentoGrid>

        {/* Data Tables Bento */}
        <BentoGrid className="grid-cols-1 @5xl:grid-cols-3">
          
          {/* Proyectos Table */}
          <BentoGridItem className="@5xl:col-span-3 min-w-0">
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm flex flex-col">
              <div className="bg-[var(--bg-surface)] rounded-none overflow-hidden border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="p-6 border-b border-[var(--border-subtle)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Estado de Proyectos</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[760px]">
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
                          const avance = clampAvance(Number(p.avance || p.avanceFisico || 0));
                          return (
                            <tr key={p.id} className="border-b border-[var(--border-subtle)] last:border-none hover:bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] transition-colors">
                              <td className="p-4 text-[13px] font-bold text-[var(--text-primary)]">{p.nombre}</td>
                              <td className="p-4 text-[13px] font-medium text-[var(--text-secondary)]">{p.tipo || "N/A"}</td>
                              <td className="p-4 text-[13px] font-medium text-[var(--text-primary)]">{p.cliente || "N/A"}</td>
                              <td className="p-4 text-[13px] font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">{formatCLP(p.presupuestoTotal || p.presupuesto || 0)}</td>
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex-1 h-1.5 bg-[var(--bg-elevated)] rounded-full overflow-hidden">
                                    <div className="h-full bg-[var(--status-info)] rounded-full" style={{ width: `${avance}%` }} />
                                  </div>
                                  <span className="text-[12px] font-bold text-[var(--text-secondary)] min-w-[30px] text-right tabular-nums">{avance}%</span>
                                </div>
                              </td>
                              <td className="p-4">
                                <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border whitespace-nowrap ${getProyBadgeColor(p.estado || "")}`}>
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
          <BentoGridItem className="@5xl:col-span-2 min-w-0">
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm flex flex-col h-full">
              <div className="bg-[var(--bg-surface)] rounded-none overflow-hidden border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] h-full flex flex-col">
                <div className="p-6 border-b border-[var(--border-subtle)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Fuerza Laboral (Top 10)</h2>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse min-w-[480px]">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        <th className="p-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Nombre</th>
                        <th className="p-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Cargo</th>
                        <th className="p-4 text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider text-right whitespace-nowrap">Sueldo Base</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!puedeVerRRHH ? (
                        <tr>
                          <td colSpan={3} className="p-8 text-center text-[var(--text-muted)] font-medium text-sm">
                            Los datos de personal y remuneraciones solo están disponibles para quienes tienen acceso al módulo de RRHH.
                          </td>
                        </tr>
                      ) : trabajadores.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-8 text-center text-[var(--text-muted)] font-medium text-sm">No hay trabajadores</td>
                        </tr>
                      ) : (
                        trabajadores.slice(0, 10).map((t) => (
                          <tr key={t.id} className="border-b border-[var(--border-subtle)] last:border-none hover:bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] transition-colors">
                            <td className="p-4">
                              <div className="text-[13px] font-bold text-[var(--text-primary)]">{`${t.nombres} ${t.apellidos}`.trim()}</div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5 whitespace-nowrap">{t.rut || "N/A"}</div>
                            </td>
                            <td className="p-4 text-[13px] font-medium text-[var(--text-secondary)]">{t.cargoId || "N/A"}</td>
                            <td className="p-4 text-[13px] font-bold text-[var(--text-primary)] text-right whitespace-nowrap tabular-nums">{formatCLP(t.sueldoBase)}</td>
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
          <BentoGridItem className="@5xl:col-span-1 min-w-0">
            <div className="p-1.5 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm flex flex-col h-full">
              <div className="bg-[var(--bg-surface)] rounded-none overflow-hidden border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] h-full flex flex-col">
                <div className="p-4 @md:p-6 border-b border-[var(--border-subtle)] flex items-center gap-3">
                  <AlertTriangle size={20} className="text-[var(--status-warning)] shrink-0" />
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
                            <span className="font-bold">{s.razonSocial}</span> tiene F30/F30-1 vencido
                            {s.vencimientoF30 ? ` (F30 al ${formatFechaCL(s.vencimientoF30)})` : ""}. Riesgo de Responsabilidad Solidaria (Ley 20.123).
                          </p>
                        </div>
                      ))}

                      {alertProyectos.map((p) => (
                        <div key={p.id} className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm relative overflow-hidden group">
                          <div className="absolute top-0 left-0 w-1 h-full bg-[var(--status-warning)]" />
                          <p className="text-[12px] font-black uppercase text-[var(--status-warning)] mb-1">
                            {esFechaVencida(p.fechaTermino) ? "Plazo Vencido" : "Cierre Próximo"}
                          </p>
                          <p className="text-[13px] text-[var(--text-primary)] font-medium leading-relaxed">
                            <span className="font-bold">{p.nombre}</span>{" "}
                            {esFechaVencida(p.fechaTermino) ? "debió finalizar el" : "finaliza el"} {formatFechaCL(p.fechaTermino)}.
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
