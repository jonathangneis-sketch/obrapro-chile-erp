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

  const obras = Array.from(new Set(trabajadores.map((t) => t.proyectoId).filter(Boolean))) as string[];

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
          <h1 className="text-3xl font-mono font-black text-[#050505] tracking-tight uppercase">Directorio de Trabajadores</h1>
          <p className="text-[#64748b] text-[11px] mt-1 font-mono uppercase tracking-widest">
            {loading ? "Cargando nómina..." : `${totales.activos} ACTIVOS DE ${totales.total} EN NÓMINA`}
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
            className="flex items-center gap-2 text-[10px] font-mono font-bold text-[#050505] border border-[#050505] bg-white px-4 py-2 hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed uppercase tracking-widest"
          >
            <Download size={14} /> EXPORTAR
          </button>
          <Link
            href="/dashboard/rrhh/trabajadores/nuevo"
            className="flex items-center gap-2 text-[10px] font-mono font-bold bg-[#050505] hover:bg-gray-800 text-white px-4 py-2 border border-[#050505] transition-colors uppercase tracking-widest"
          >
            <UserPlus size={14} /> NUEVO TRABAJADOR
          </Link>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-[#050505] p-4 flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
          <input
            type="text"
            placeholder="BUSCAR POR NOMBRE, RUT O CARGO..."
            className="w-full pl-9 pr-4 py-2 text-[11px] font-mono bg-transparent border border-[#050505] text-[#050505] placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#050505] uppercase"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto shrink-0">
          <div className="relative w-full sm:w-auto">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="w-full sm:w-auto appearance-none pl-3 pr-8 py-2 text-[11px] font-mono bg-transparent border border-[#050505] text-[#050505] focus:outline-none focus:ring-1 focus:ring-[#050505] uppercase"
            >
              <option value="todos">TODOS LOS ESTADOS</option>
              <option value="activo">ACTIVOS</option>
              <option value="inactivo">INACTIVOS</option>
              <option value="finiquitado">FINIQUITADOS</option>
              <option value="licencia">CON LICENCIA</option>
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#050505] pointer-events-none" />
          </div>
          {obras.length > 0 && (
            <div className="relative w-full sm:w-auto">
              <select
                value={filtroObra}
                onChange={(e) => setFiltroObra(e.target.value)}
                className="w-full sm:w-auto appearance-none pl-3 pr-8 py-2 text-[11px] font-mono bg-transparent border border-[#050505] text-[#050505] focus:outline-none focus:ring-1 focus:ring-[#050505] uppercase"
              >
                <option value="todas">TODAS LAS OBRAS</option>
                {obras.map((o) => <option key={o} value={o}>{o.toUpperCase()}</option>)}
              </select>
              <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#050505] pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white border border-[#050505] overflow-hidden">
        {/* Table header (Oculto en móvil) */}
        <div className="hidden lg:grid grid-cols-12 gap-4 px-5 py-3 border-b border-[#050505] bg-gray-50 text-[10px] font-mono font-bold uppercase tracking-widest text-[#050505]">
          <div className="col-span-3">TRABAJADOR</div>
          <div className="col-span-3">EMAIL</div>
          <div className="col-span-2">CARGO</div>
          <div className="col-span-2">INGRESO</div>
          <div className="col-span-1">ESTADO</div>
          <div className="col-span-1 text-right">ACCIÓN</div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 size={22} className="animate-spin text-[#050505]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-500 text-[11px] font-mono uppercase tracking-widest">
            {trabajadores.length === 0
              ? "AÚN NO HAY TRABAJADORES REGISTRADOS. COMIENZA AGREGANDO EL PRIMERO."
              : "NO HAY RESULTADOS PARA ESTE FILTRO."}
          </div>
        ) : (
          <div className="divide-y divide-[#050505]">
            {filtered.map((t) => {
              const estado = (t.estado ?? "inactivo") as keyof typeof ESTADO_CFG;
              const cfg = ESTADO_CFG[estado] ?? ESTADO_CFG.inactivo;
              const EstIcon = cfg.icon;
              return (
                <div
                  key={t.id}
                  className="flex flex-col gap-3 p-4 lg:grid lg:grid-cols-12 lg:gap-4 lg:px-5 lg:py-3.5 lg:items-center hover:bg-gray-50 transition-colors group"
                >
                  <div className="lg:col-span-3 flex items-center gap-3">
                    <div className="w-10 h-10 lg:w-9 lg:h-9 bg-gray-100 border border-[#050505] text-[#050505] flex items-center justify-center text-sm font-black shrink-0 select-none">
                      {(t.nombres?.[0] ?? "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/rrhh/trabajadores/${t.id}`}
                        className="text-[13px] font-mono font-bold text-[#050505] group-hover:underline transition-colors truncate block uppercase"
                      >
                        {t.nombres} {t.apellidos}
                      </Link>
                      <p className="text-[11px] text-gray-500 font-mono truncate">{t.rut ? formatearRut(t.rut) : "—"}</p>
                    </div>
                  </div>

                  <div className="lg:col-span-3 flex items-center gap-2 text-[11px] font-mono text-gray-600 truncate uppercase">
                    <span className="lg:hidden text-[10px] font-bold text-[#050505] w-16 shrink-0 tracking-widest">EMAIL</span>
                    <span className="truncate">{t.emailEmpresa || t.emailPersonal || "—"}</span>
                  </div>

                  <div className="lg:col-span-2 flex items-center gap-2 text-[11px] font-mono text-gray-600 truncate uppercase">
                    <span className="lg:hidden text-[10px] font-bold text-[#050505] w-16 shrink-0 tracking-widest">CARGO</span>
                    <Briefcase size={12} className="hidden lg:block text-gray-400 shrink-0" />
                    <span className="truncate">{t.cargoId ?? "—"}</span>
                  </div>

                  <div className="lg:col-span-2 flex items-center gap-2 text-[11px] font-mono text-gray-600 uppercase">
                    <span className="lg:hidden text-[10px] font-bold text-[#050505] w-16 shrink-0 tracking-widest">INGRESO</span>
                    <CalendarDays size={12} className="hidden lg:block text-gray-400 shrink-0" />
                    {formatFecha(t.fechaIngreso)}
                  </div>

                  <div className="lg:col-span-1 flex items-center gap-2">
                    <span className="lg:hidden text-[10px] font-bold text-[#050505] w-16 shrink-0 tracking-widest">ESTADO</span>
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[9px] font-mono font-bold border uppercase tracking-widest ${cfg.classes}`}>
                      <EstIcon size={9} />
                      {cfg.label}
                    </span>
                  </div>

                  <div className="lg:col-span-1 flex justify-start lg:justify-end mt-3 lg:mt-0 border-t border-[#050505] lg:border-t-0 pt-3 lg:pt-0">
                    <Link
                      href={`/dashboard/rrhh/trabajadores/${t.id}`}
                      className="inline-flex w-full lg:w-auto items-center justify-center gap-2 px-3 py-1.5 text-[10px] font-mono font-bold text-[#050505] hover:text-white hover:bg-[#050505] bg-white border border-[#050505] transition-all uppercase tracking-widest"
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
