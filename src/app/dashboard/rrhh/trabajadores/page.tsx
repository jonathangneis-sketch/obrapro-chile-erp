"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { exportarNominaCSV, cargoLabel } from "@/lib/shared/trabajador";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  Search, Filter, Plus, Eye, CheckCircle2, XCircle,
  Building2, Briefcase, CalendarDays, FileText, Loader2,
  UserPlus, Download, ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { formatearRut } from "@/lib/utils";

const ESTADO_CFG = {
  activo:      { label: "Activo",       icon: CheckCircle2, classes: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]" },
  inactivo:    { label: "Inactivo",     icon: XCircle,      classes: "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]" },
  finiquitado: { label: "Finiquitado",  icon: XCircle,      classes: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]" },
  licencia:    { label: "Con Licencia", icon: CheckCircle2, classes: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]" },
} as const;

const formatFecha = (v: any): string => {
  if (!v) return "—";
  if (typeof v === "string") return formatFechaCL(v);
  try {
    let ms = 0;
    if (v.toMillis) ms = v.toMillis();
    else if (v.seconds) ms = v.seconds * 1000;
    else ms = new Date(v).getTime();
    
    if (!ms || isNaN(ms)) return "—";
    return new Date(ms).toLocaleDateString("es-CL");
  } catch {
    return "—";
  }
};

export default function DirectorioTrabajadoresPage() {
  const { sesion, loading: authLoading } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroObra, setFiltroObra] = useState("todas");

  const [errorCarga, setErrorCarga] = useState(false);
  const [nombresObra, setNombresObra] = useState<Record<string, string>>({});

  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (authLoading) return;
    if (!orgId) {
      // Sin organización activa no hay nada que cargar: no dejar el spinner infinito.
      setLoading(false);
      return;
    }
    let cancelado = false;
    rrhhDocumentosApplicationService
      .listTrabajadores(orgId)
      .then((t) => {
        if (!cancelado) setTrabajadores(t);
      })
      .catch((e: unknown) => {
        console.error("[Directorio] Error cargando trabajadores:", e);
        if (!cancelado) setErrorCarga(true);
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    // Nombres de obra para el filtro (el trabajador solo guarda el id).
    new ProjectRepository()
      .listByOrganization(orgId)
      .then((ps) => {
        if (!cancelado) setNombresObra(Object.fromEntries(ps.map((p) => [p.id, p.nombre])));
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId, authLoading]);

  const obras = Array.from(new Set(trabajadores.map((t) => t.proyectoId).filter(Boolean))) as string[];

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    const matchSearch =
      t.nombres?.toLowerCase().includes(q) ||
      t.apellidos?.toLowerCase().includes(q) ||
      t.rut?.toLowerCase().includes(q) ||
      t.cargoId?.toLowerCase().includes(q) ||
      (t.cargoId ? cargoLabel(t.cargoId).toLowerCase().includes(q) : false);
    const matchEstado = filtroEstado === "todos" || t.estado === filtroEstado;
    const matchObra = filtroObra === "todas" || t.proyectoId === filtroObra;
    return matchSearch && matchEstado && matchObra;
  });

  const totales = {
    activos: trabajadores.filter((t) => t.estado === "activo").length,
    total: trabajadores.length,
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-7xl mx-auto p-4 md:p-8">

      {/* Header */}
      <div className="flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-mono font-black text-[var(--text-primary)] tracking-tight uppercase break-words">Directorio de Trabajadores</h1>
          <p className="text-[var(--text-muted)] text-[11px] mt-1 font-mono uppercase tracking-widest">
            {loading ? "Cargando nómina..." : `${totales.activos} ACTIVOS DE ${totales.total} EN NÓMINA`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => exportarNominaCSV(filtered)}
            disabled={loading || filtered.length === 0}
            title={
              filtered.length === 0
                ? "No hay trabajadores que exportar con los filtros actuales."
                : `Exporta ${filtered.length} trabajador(es) a CSV`
            }
            className="flex items-center gap-2 text-[10px] font-mono font-bold text-[var(--text-primary)] border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-2 hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed uppercase tracking-widest"
          >
            <Download size={14} /> EXPORTAR
          </button>
          <Link
            href="/dashboard/rrhh/trabajadores/nuevo"
            className="flex items-center gap-2 text-[10px] font-mono font-bold bg-[var(--text-primary)] hover:bg-[var(--text-primary)] text-[var(--bg-surface)] px-4 py-2 border border-[var(--text-primary)] transition-colors uppercase tracking-widest"
          >
            <UserPlus size={14} /> NUEVO TRABAJADOR
          </Link>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-4 flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
          <input
            type="text"
            placeholder="BUSCAR POR NOMBRE, RUT O CARGO..."
            className="w-full pl-9 pr-4 py-2 text-[11px] font-mono bg-transparent border border-[var(--text-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto shrink-0">
          <div className="relative w-full sm:w-auto">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="w-full sm:w-auto appearance-none pl-3 pr-8 py-2 text-[11px] font-mono bg-transparent border border-[var(--text-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase"
            >
              <option value="todos">TODOS LOS ESTADOS</option>
              <option value="activo">ACTIVOS</option>
              <option value="inactivo">INACTIVOS</option>
              <option value="finiquitado">FINIQUITADOS</option>
              <option value="licencia">CON LICENCIA</option>
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-primary)] pointer-events-none" />
          </div>
          {obras.length > 0 && (
            <div className="relative w-full sm:w-auto">
              <select
                value={filtroObra}
                onChange={(e) => setFiltroObra(e.target.value)}
                className="w-full sm:w-auto appearance-none pl-3 pr-8 py-2 text-[11px] font-mono bg-transparent border border-[var(--text-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase"
              >
                <option value="todas">TODAS LAS OBRAS</option>
                {obras.map((o) => <option key={o} value={o}>{(nombresObra[o] ?? o).toUpperCase()}</option>)}
              </select>
              <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-primary)] pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] overflow-hidden">
        {/* Table header (Oculto en móvil) */}
        <div className="hidden @4xl:grid @4xl:grid-cols-[minmax(0,3fr)_minmax(0,3fr)_minmax(0,2fr)_110px_130px_120px] gap-4 px-5 py-3 border-b border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
          <div>TRABAJADOR</div>
          <div>EMAIL</div>
          <div>CARGO</div>
          <div>INGRESO</div>
          <div>ESTADO</div>
          <div className="text-right">ACCIÓN</div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 size={22} className="animate-spin text-[var(--text-primary)]" />
          </div>
        ) : errorCarga ? (
          <div role="alert" className="text-center py-16 text-[var(--status-error)] text-[11px] font-mono uppercase tracking-widest">
            NO SE PUDO CARGAR LA NÓMINA. RECARGA LA PÁGINA O REVISA TU CONEXIÓN.
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-[var(--text-muted)] text-[11px] font-mono uppercase tracking-widest">
            {trabajadores.length === 0
              ? "AÚN NO HAY TRABAJADORES REGISTRADOS. COMIENZA AGREGANDO EL PRIMERO."
              : "NO HAY RESULTADOS PARA ESTE FILTRO."}
          </div>
        ) : (
          <div className="divide-y divide-[var(--text-primary)]">
            {filtered.map((t) => {
              const estado = (t.estado ?? "inactivo") as keyof typeof ESTADO_CFG;
              const cfg = ESTADO_CFG[estado] ?? ESTADO_CFG.inactivo;
              const EstIcon = cfg.icon;
              return (
                <div
                  key={t.id}
                  className="flex flex-col gap-3 p-4 @4xl:grid @4xl:grid-cols-[minmax(0,3fr)_minmax(0,3fr)_minmax(0,2fr)_110px_130px_120px] @4xl:gap-4 @4xl:px-5 @4xl:py-3.5 @4xl:items-center hover:bg-[var(--bg-elevated)] transition-colors group"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <div className="w-10 h-10 @4xl:w-9 @4xl:h-9 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[var(--text-primary)] flex items-center justify-center text-sm font-black shrink-0 select-none">
                      {(t.nombres?.[0] ?? "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/rrhh/trabajadores/${t.id}`}
                        className="text-[13px] font-mono font-bold text-[var(--text-primary)] group-hover:underline transition-colors truncate block uppercase"
                      >
                        {t.nombres} {t.apellidos}
                      </Link>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono truncate">{t.rut ? formatearRut(t.rut) : "—"}</p>
                    </div>
                  </div>

                  <div className="min-w-0 flex items-center gap-2 text-[11px] font-mono text-[var(--text-secondary)] truncate uppercase">
                    <span className="@4xl:hidden text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">EMAIL</span>
                    <span className="truncate">{t.emailEmpresa || t.emailPersonal || "—"}</span>
                  </div>

                  <div className="min-w-0 flex items-center gap-2 text-[11px] font-mono text-[var(--text-secondary)] truncate uppercase">
                    <span className="@4xl:hidden text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">CARGO</span>
                    <Briefcase size={12} className="hidden @4xl:block text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">{t.cargoId ? cargoLabel(t.cargoId) : "—"}</span>
                  </div>

                  <div className="min-w-0 flex items-center gap-2 text-[11px] font-mono text-[var(--text-secondary)] uppercase">
                    <span className="@4xl:hidden text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">INGRESO</span>
                    <CalendarDays size={12} className="hidden @4xl:block text-[var(--text-muted)] shrink-0" />
                    {formatFecha(t.fechaIngreso)}
                  </div>

                  <div className="min-w-0 flex items-center gap-2">
                    <span className="@4xl:hidden text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">ESTADO</span>
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[9.5px] font-mono font-bold border uppercase tracking-widest whitespace-nowrap ${cfg.classes}`}>
                      <EstIcon size={9} />
                      {cfg.label}
                    </span>
                  </div>

                  <div className="min-w-0 flex justify-start @4xl:justify-end mt-3 @4xl:mt-0 border-t border-[var(--text-primary)] @4xl:border-t-0 pt-3 @4xl:pt-0">
                    <Link
                      href={`/dashboard/rrhh/trabajadores/${t.id}`}
                      className="inline-flex w-full @4xl:w-auto items-center justify-center gap-2 px-3 py-1.5 text-[10px] font-mono font-bold text-[var(--text-primary)] hover:text-[var(--bg-surface)] hover:bg-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--text-primary)] transition-all uppercase tracking-widest"
                    >
                      <Eye size={12} />
                      VER FICHA
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
