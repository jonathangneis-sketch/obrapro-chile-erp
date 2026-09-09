"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { exportarNominaCSV } from "@/lib/shared/trabajador";
import {
  Search, Filter, Plus, Eye, CheckCircle2, XCircle,
  Building2, Briefcase, CalendarDays, FileText, Loader2,
  UserPlus, Download, ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { formatearRut } from "@/lib/utils";

const ESTADO_CFG = {
  activo:      { label: "Activo",       icon: CheckCircle2, classes: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  inactivo:    { label: "Inactivo",     icon: XCircle,      classes: "bg-slate-500/10 text-slate-500 border-slate-500/20" },
  finiquitado: { label: "Finiquitado",  icon: XCircle,      classes: "bg-red-500/10 text-red-600 border-red-500/20" },
  licencia:    { label: "Con Licencia", icon: CheckCircle2, classes: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
} as const;

const formatFecha = (v: any): string => {
  if (!v) return "—";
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
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroObra, setFiltroObra] = useState("todas");

  useEffect(() => {
    if (!sesion?.organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadores(sesion.organizationId)
      .then(setTrabajadores)
      .finally(() => setLoading(false));
  }, [sesion]);

  const obras = Array.from(new Set(trabajadores.map((t) => t.proyectoId).filter(Boolean)));

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    const matchSearch =
      t.nombres?.toLowerCase().includes(q) ||
      t.apellidos?.toLowerCase().includes(q) ||
      t.rut?.toLowerCase().includes(q) ||
      t.cargoId?.toLowerCase().includes(q);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Directorio de Trabajadores</h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1">
            {loading ? "Cargando nómina..." : `${totales.activos} activos de ${totales.total} en nómina`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => exportarNominaCSV(filtered)}
            disabled={loading || filtered.length === 0}
            title={
              filtered.length === 0
                ? "No hay trabajadores que exportar con los filtros actuales."
                : `Exporta ${filtered.length} trabajador(es) a CSV`
            }
            className="flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 rounded-lg hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download size={15} /> Exportar
          </button>
          <Link
            href="/dashboard/rrhh/trabajadores/nuevo"
            className="flex items-center gap-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg shadow-lg shadow-blue-500/20 transition-colors"
          >
            <UserPlus size={15} /> Nuevo Trabajador
          </Link>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
          <input
            type="text"
            placeholder="Buscar por nombre, RUT o cargo..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <div className="relative">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 text-sm bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="todos">Todos los estados</option>
              <option value="activo">Activos</option>
              <option value="inactivo">Inactivos</option>
              <option value="finiquitado">Finiquitados</option>
              <option value="licencia">Con Licencia</option>
            </select>
            <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
          </div>
          {obras.length > 0 && (
            <div className="relative">
              <select
                value={filtroObra}
                onChange={(e) => setFiltroObra(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 text-sm bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)] focus:outline-none focus:border-[var(--primary)]"
              >
                <option value="todas">Todas las obras</option>
                {obras.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-12 gap-4 px-5 py-3 border-b border-[var(--border-default)] bg-[var(--bg-base)]/70 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <div className="col-span-3">Trabajador</div>
          <div className="col-span-3">Email</div>
          <div className="col-span-2">Cargo</div>
          <div className="col-span-2">Ingreso</div>
          <div className="col-span-1">Estado</div>
          <div className="col-span-1 text-right">Acción</div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-[var(--text-muted)] text-sm">
            {trabajadores.length === 0
              ? "Aún no hay trabajadores registrados. Comienza agregando el primero."
              : "No hay resultados para este filtro."}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((t) => {
              const estado = (t.estado ?? "inactivo") as keyof typeof ESTADO_CFG;
              const cfg = ESTADO_CFG[estado] ?? ESTADO_CFG.inactivo;
              const EstIcon = cfg.icon;
              return (
                <div
                  key={t.id}
                  className="grid grid-cols-12 gap-4 px-5 py-3.5 items-center hover:bg-[var(--bg-elevated)] transition-colors group"
                >
                  <div className="col-span-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-600 flex items-center justify-center text-sm font-black shrink-0 select-none">
                      {(t.nombres?.[0] ?? "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/rrhh/trabajadores/${t.id}`}
                        className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-blue-500 transition-colors truncate block capitalize"
                      >
                        {t.nombres} {t.apellidos}
                      </Link>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono truncate">{t.rut ? formatearRut(t.rut) : "—"}</p>
                    </div>
                  </div>

                  <div className="col-span-3 flex items-center gap-1.5 text-sm text-[var(--text-secondary)] truncate">
                    <span className="truncate">{t.emailEmpresa || t.emailPersonal || "—"}</span>
                  </div>

                  <div className="col-span-2 flex items-center gap-1.5 text-sm text-[var(--text-secondary)] truncate">
                    <Briefcase size={13} className="text-[var(--text-muted)] shrink-0" />
                    <span className="truncate capitalize">{t.cargoId ?? "—"}</span>
                  </div>

                  <div className="col-span-2 flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                    <CalendarDays size={13} className="text-[var(--text-muted)] shrink-0" />
                    {formatFecha(t.fechaIngreso)}
                  </div>

                  <div className="col-span-1">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold border ${cfg.classes}`}>
                      <EstIcon size={10} />
                      {cfg.label}
                    </span>
                  </div>

                  <div className="col-span-1 flex justify-end">
                    <Link
                      href={`/dashboard/rrhh/trabajadores/${t.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 hover:text-white hover:bg-blue-600 bg-blue-500/10 border border-blue-500/20 transition-all duration-150 group-hover:border-blue-400 whitespace-nowrap"
                    >
                      <Eye size={13} />
                      Ver ficha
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
