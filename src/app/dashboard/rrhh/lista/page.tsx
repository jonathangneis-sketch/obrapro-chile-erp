"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { nombreCompleto, inicial, cargoLabel, fechaCL } from "@/lib/shared/trabajador";
import {
  Users, Search, Download, ChevronRight, CalendarDays,
  UserCheck, UserX, Filter, HardHat, Loader2
} from "lucide-react";
import Link from "next/link";

const ESTADO_BADGE: Record<string, { label: string; classes: string }> = {
  activo:      { label: "Activo",      classes: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  inactivo:    { label: "Inactivo",    classes: "bg-slate-500/10 text-slate-500 border-slate-500/20" },
  finiquitado: { label: "Finiquitado", classes: "bg-red-500/10 text-red-600 border-red-500/20" },
  licencia:    { label: "Con Licencia", classes: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
};

export default function ListaEmpleadosPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  useEffect(() => {
    if (!sesion?.organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadores(sesion.organizationId)
      .then(setTrabajadores)
      .finally(() => setLoading(false));
  }, [sesion]);

  const filtered = useMemo(() => {
    return trabajadores.filter((t) => {
      const q = search.toLowerCase();
      const matchSearch =
        nombreCompleto(t).toLowerCase().includes(q) ||
        t.rut?.toLowerCase().includes(q) ||
        cargoLabel(t.cargoId).toLowerCase().includes(q);
      const matchEstado = filtroEstado === "todos" || t.estado === filtroEstado;
      return matchSearch && matchEstado;
    });
  }, [trabajadores, search, filtroEstado]);

  const activos = trabajadores.filter((t) => t.estado === "activo").length;
  const inactivos = trabajadores.filter((t) => t.estado !== "activo").length;

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      {/* Header */}
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
            <ChevronRight size={14} />
            <span className="text-[var(--text-primary)] font-semibold">Lista de Empleados</span>
          </div>
          <button className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] border border-[var(--border-default)] px-3 py-1.5 rounded-md hover:bg-[var(--bg-elevated)] transition-colors">
            <Download size={13} /> Exportar
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 pt-8">
        {/* Título y KPIs */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-1">Directorio de Empleados</h1>
          <p className="text-sm text-[var(--text-secondary)]">Nómina completa de colaboradores activos e inactivos de la organización.</p>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: "Total Nómina", value: trabajadores.length, icon: Users, color: "#6366f1" },
            { label: "Activos", value: activos, icon: UserCheck, color: "#10b981" },
            { label: "Inactivos / Finiquitados", value: inactivos, icon: UserX, color: "#ef4444" },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${kpi.color}15`, color: kpi.color }}>
                <kpi.icon size={18} />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">{kpi.label}</p>
                <p className="text-2xl font-black text-[var(--text-primary)]">{kpi.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filtros */}
        <div className="flex gap-3 mb-4">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar por nombre, RUT, cargo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-[var(--text-muted)]" />
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="todos">Todos los estados</option>
              <option value="activo">Activos</option>
              <option value="inactivo">Inactivos</option>
              <option value="finiquitado">Finiquitados</option>
              <option value="licencia">Con Licencia</option>
            </select>
          </div>
        </div>

        {/* Tabla */}
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={24} className="animate-spin text-[var(--text-muted)]" />
          </div>
        ) : (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden">
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60">
              {["Trabajador", "RUT", "Cargo", "Ingreso", "Estado"].map((h, i) => (
                <div key={h} className={`text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] ${i === 0 ? "col-span-3" : i === 2 ? "col-span-3" : i === 3 ? "col-span-3" : "col-span-2"}`}>{h}</div>
              ))}
            </div>
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-[var(--text-secondary)] text-sm">
                {trabajadores.length === 0 ? "No hay trabajadores registrados aún." : "No hay resultados para la búsqueda."}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((t) => {
                  const badge = ESTADO_BADGE[t.estado ?? "inactivo"] ?? ESTADO_BADGE.inactivo;
                  return (
                    <Link
                      key={t.id}
                      href={`/dashboard/rrhh/trabajadores/${t.id}`}
                      className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-[var(--bg-elevated)] transition-colors group"
                    >
                      <div className="col-span-3 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-500 flex items-center justify-center text-xs font-black shrink-0">
                          {inicial(t)}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-indigo-500 transition-colors">{nombreCompleto(t)}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">{t.tipoContrato?.replace(/_/g, " ") ?? "—"}</p>
                        </div>
                      </div>
                      <div className="col-span-2 text-xs text-[var(--text-secondary)] font-mono">{t.rut ?? "—"}</div>
                      <div className="col-span-3 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <HardHat size={11} className="text-[var(--text-muted)]" />
                        {cargoLabel(t.cargoId)}
                      </div>
                      <div className="col-span-3 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <CalendarDays size={11} className="text-[var(--text-muted)]" />
                        {fechaCL(t.fechaIngreso)}
                      </div>
                      <div className="col-span-1">
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${badge.classes}`}>{badge.label}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
