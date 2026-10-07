"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { motion } from "framer-motion";
import { empresaRepository } from "@/lib/repositories/EmpresaRepository";
import { FileSignature, Search, Plus, X, Loader2, Users, CheckCircle2 } from "lucide-react";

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
        <div className="p-6 bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] rounded-md border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

type TipoSesion = "Ordinaria" | "Extraordinaria";
type EstadoActa = "Borrador" | "Aprobada" | "Firmada";

interface Acta {
  id: string;
  organizationId: string;
  fecha: string;
  tipoSesion: TipoSesion;
  asistentes: string;
  acuerdos: string;
  estado: EstadoActa;
}

const hoy = () => fechaISOLocal();

function DirectorioModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Acta[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Acta>>({
    fecha: hoy(),
    tipoSesion: "Ordinaria",
    asistentes: "",
    acuerdos: "",
    estado: "Borrador",
  });

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const docs = await empresaRepository.listActas<Acta>(organizationId);
      setItems(docs.sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")));
    } catch (error) {
      console.error("Error cargando actas:", error);
      toast.error("No se pudieron cargar las actas de directorio.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading || !organizationId || isAnonymous) return;
    if (!form.acuerdos) {
      toast.error("Describe los acuerdos de la sesión antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      await empresaRepository.saveActa(organizationId, form);
      toast.success("Acta registrada.");
      setShowForm(false);
      setForm({ fecha: hoy(), tipoSesion: "Ordinaria", asistentes: "", acuerdos: "", estado: "Borrador" });
      cargar();
    } catch (error) {
      console.error("Error guardando acta:", error);
      toast.error("No se pudo guardar el acta.");
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (a: Acta, estado: EstadoActa) => {
    try {
      await empresaRepository.updateActaEstado(a.id, estado);
      setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, estado } : x)));
      toast.success(`Acta del ${formatFechaCL(a.fecha)} → ${estado}.`);
    } catch (error) {
      console.error("Error actualizando acta:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const filtered = items.filter((a) => {
    if (!search) return true;
    return a.acuerdos?.toLowerCase().includes(search.toLowerCase());
  });

  const kpis = useMemo(() => {
    const firmadas = items.filter((a) => a.estado === "Firmada").length;
    const borrador = items.filter((a) => a.estado === "Borrador").length;
    return { total: items.length, firmadas, borrador };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-4 @xl:gap-6">
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] flex items-center justify-center">
              <FileSignature size={24} />
            </div>
            <div className="min-w-0">
              <p className="break-words text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Sesiones</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center">
              <CheckCircle2 size={24} />
            </div>
            <div className="min-w-0">
              <p className="break-words text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Firmadas</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.firmadas}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <Users size={24} />
            </div>
            <div className="min-w-0">
              <p className="break-words text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">En Borrador</p>
              <p className="text-3xl font-black text-[var(--status-warning)] tracking-tight mt-1">{loading ? "—" : kpis.borrador}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col @2xl:flex-row gap-4 items-start @2xl:items-center justify-between">
        <div className="relative w-full @2xl:w-96 @2xl:max-w-[60%]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por acuerdo…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl font-bold text-[13px] flex-shrink-0"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? "Cancelar" : "Nueva Acta"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-5"
        >
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha</label>
            <input
              type="date"
              value={form.fecha}
              onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tipo de Sesión</label>
            <select
              value={form.tipoSesion}
              onChange={(e) => setForm((f) => ({ ...f, tipoSesion: e.target.value as TipoSesion }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Ordinaria">Ordinaria</option>
              <option value="Extraordinaria">Extraordinaria</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Asistentes</label>
            <input
              type="text"
              value={form.asistentes}
              onChange={(e) => setForm((f) => ({ ...f, asistentes: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Acuerdos de la Sesión</label>
            <textarea
              value={form.acuerdos}
              onChange={(e) => setForm((f) => ({ ...f, acuerdos: e.target.value }))}
              rows={3}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Acta
            </button>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        {loading && (
          <div className="py-10 text-center text-[var(--text-muted)]">
            <Loader2 size={18} className="animate-spin inline-block mr-2" />
            Cargando actas...
          </div>
        )}
        {!loading && filtered.map((a) => (
          <div key={a.id} className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 @md:p-6">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {a.tipoSesion} · {formatFechaCL(a.fecha)}
                </span>
                {a.asistentes && (
                  <p className="text-[12px] text-[var(--text-secondary)] mt-1">Asistentes: {a.asistentes}</p>
                )}
              </div>
              <select
                value={a.estado}
                onChange={(e) => cambiarEstado(a, e.target.value as EstadoActa)}
                className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent flex-shrink-0 ${
                  a.estado === "Firmada"
                    ? "text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                    : a.estado === "Aprobada"
                    ? "text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]"
                    : "text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                }`}
              >
                <option value="Borrador">Borrador</option>
                <option value="Aprobada">Aprobada</option>
                <option value="Firmada">Firmada</option>
              </select>
            </div>
            <p className="break-words text-[13px] text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">{a.acuerdos}</p>
          </div>
        ))}
        {!loading && filtered.length === 0 && (
          <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
            {items.length === 0
              ? "No hay actas de directorio registradas."
              : "No se encontraron resultados con esos filtros."}
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <div className="p-4 @xl:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <div className="mb-6 @xl:mb-8">
          <h1 className="break-words text-2xl @md:text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Directorio y Actas</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Gestión de reuniones, acuerdos y firmas de directorio.</p>
        </div>
        <DirectorioModule />
      </div>
    </LocalErrorBoundary>
  );
}
