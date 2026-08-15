"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { Palmtree, PlaneTakeoff, ShieldCheck, Search, Plus, CalendarDays, Check, X as XIcon, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import VacacionSolicitudModal, { type SolicitudVacaciones } from "@/components/rrhh/VacacionSolicitudModal";

interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function VacacionesModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [solicitudes, setSolicitudes] = useState<SolicitudVacaciones[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [actuando, setActuando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const data = await rrhhDocumentosApplicationService.listVacaciones<SolicitudVacaciones>(organizationId);
      data.sort((a, b) => b.fechaInicio.toMillis() - a.fechaInicio.toMillis());
      setSolicitudes(data);
    } catch (error) {
      console.error("Error cargando solicitudes de vacaciones:", error);
      toast.error("No se pudieron cargar las solicitudes de vacaciones.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleDecidir = async (id: string, estado: "Aprobado" | "Rechazado") => {
    setActuando(id);
    try {
      await rrhhDocumentosApplicationService.actualizarEstadoVacaciones(id, estado);
      toast.success(`Solicitud ${estado.toLowerCase()}.`);
      await cargar();
    } catch (error) {
      console.error("Error actualizando solicitud:", error);
      toast.error("No se pudo actualizar la solicitud.");
    } finally {
      setActuando(null);
    }
  };

  const kpis = useMemo(() => {
    const pendientes = solicitudes.filter((s) => s.estado === "Pendiente").length;
    const activasHoy = solicitudes.filter((s) => {
      if (s.estado !== "Aprobado") return false;
      const now = Date.now();
      return s.fechaInicio.toMillis() <= now && s.fechaFin.toMillis() >= now;
    }).length;
    const diasAprobadosAno = solicitudes
      .filter((s) => s.estado === "Aprobado" && s.fechaInicio.toDate().getFullYear() === new Date().getFullYear())
      .reduce((sum, s) => sum + s.diasSolicitados, 0);
    return { pendientes, activasHoy, diasAprobadosAno };
  }, [solicitudes]);

  const filtered = solicitudes.filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return s.trabajadorNombre.toLowerCase().includes(q) || s.trabajadorRut.includes(q);
  });

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* HEADER BENTO KPIs — reales, sobre solicitudes cargadas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20 shadow-inner">
              <Palmtree size={26} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">De Vacaciones Hoy</p>
              <p className="text-4xl font-black font-sora tracking-tight text-[var(--text-primary)] mt-1">{loading ? "—" : kpis.activasHoy}</p>
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-amber-500/20 shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20 shadow-inner">
              <PlaneTakeoff size={26} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Solicitudes Pendientes</p>
              <p className="text-4xl font-black font-sora text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.pendientes}</p>
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-emerald-500/20 shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/20 shadow-inner">
              <ShieldCheck size={26} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-500/80">Días Aprobados ({new Date().getFullYear()})</p>
              <p className="text-4xl font-black font-sora text-emerald-500 tracking-tight mt-1">{loading ? "—" : kpis.diasAprobadosAno}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por trabajador o RUT…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm(true)}
          disabled={!organizationId}
          className="shrink-0 flex items-center gap-2 bg-[var(--primary)] hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl px-6 py-3 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all"
        >
          <Plus size={18} strokeWidth={2.5} />
          Registrar Solicitud
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[2rem] overflow-hidden shadow-2xl shadow-black/5"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Trabajador", "Periodo Solicitado", "Días Hábiles", "Estado", ""].map((h) => (
                  <th key={h} className="px-8 py-5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-8 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando solicitudes...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((s) => (
                <tr key={s.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center font-bold text-[14px] text-[var(--text-secondary)]">
                        {s.trabajadorNombre.charAt(0)}
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-[var(--text-primary)]">{s.trabajadorNombre}</p>
                        <p className="text-[12px] font-mono text-[var(--text-muted)] mt-0.5">{s.trabajadorRut}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]">
                      <CalendarDays size={14} className="text-[var(--text-muted)]" />
                      {s.fechaInicio.toDate().toLocaleDateString("es-CL")} al {s.fechaFin.toDate().toLocaleDateString("es-CL")}
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-2xl font-black font-sora tracking-tight text-[var(--primary)]">{s.diasSolicitados}</span>
                  </td>
                  <td className="px-8 py-6">
                    <span className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] rounded-lg border ${
                      s.estado === "Aprobado"
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                        : s.estado === "Rechazado"
                        ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                        : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                    }`}>
                      {s.estado}
                    </span>
                  </td>
                  <td className="px-8 py-6 text-right">
                    {s.estado === "Pendiente" && (
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleDecidir(s.id, "Aprobado")}
                          disabled={actuando === s.id}
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-emerald-500 hover:bg-emerald-500/10 border border-emerald-500/20 transition-all disabled:opacity-50"
                          title="Aprobar"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          onClick={() => handleDecidir(s.id, "Rechazado")}
                          disabled={actuando === s.id}
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-500/10 border border-rose-500/20 transition-all disabled:opacity-50"
                          title="Rechazar"
                        >
                          <XIcon size={16} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {solicitudes.length === 0
                ? "Todavía no hay solicitudes de vacaciones registradas."
                : "No se encontraron solicitudes con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>

      <VacacionSolicitudModal
        isOpen={showForm}
        organizationId={organizationId}
        onClose={() => setShowForm(false)}
        onSaved={cargar}
      />
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Gestión de Vacaciones</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Solicitudes de feriado legal — Art. 67 Código del Trabajo.</p>
        </div>
        <VacacionesModule />
      </div>
    </LocalErrorBoundary>
  );
}
