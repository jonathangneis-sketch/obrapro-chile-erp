"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { Gavel, Search, Plus, X, Loader2, ShieldAlert, Calendar } from "lucide-react";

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

type Materia = "Laboral" | "Civil" | "Tributario" | "Otro";
type EstadoJuicio = "Activa" | "Terminada" | "Archivada";

interface Juicio {
  id: string;
  organizationId: string;
  caratulado: string;
  tribunal: string;
  rol: string;
  materia: Materia;
  contraparte: string;
  estado: EstadoJuicio;
  provision: number;
  fechaInicio: string;
  proximaAudiencia: string;
  observaciones: string;
}

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
const hoy = () => new Date().toISOString().slice(0, 10);

function JuiciosModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Juicio[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Juicio>>({
    caratulado: "",
    tribunal: "",
    rol: "",
    materia: "Laboral",
    contraparte: "",
    estado: "Activa",
    provision: undefined,
    fechaInicio: hoy(),
    proximaAudiencia: "",
    observaciones: "",
  });

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const docs = await legalRepository.listJuicios(organizationId);
      setItems(docs as Juicio[]);
    } catch (error) {
      console.error("Error cargando juicios:", error);
      toast.error("No se pudieron cargar las causas legales.");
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
    if (!form.caratulado || !form.tribunal) {
      toast.error("Completa el caratulado y el tribunal antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      await legalRepository.saveJuicio(organizationId, { ...form, provision: form.provision ?? 0 });
      toast.success("Causa registrada.");
      setShowForm(false);
      setForm({
        caratulado: "",
        tribunal: "",
        rol: "",
        materia: "Laboral",
        contraparte: "",
        estado: "Activa",
        provision: undefined,
        fechaInicio: hoy(),
        proximaAudiencia: "",
        observaciones: "",
      });
      cargar();
    } catch (error) {
      console.error("Error guardando juicio:", error);
      toast.error("No se pudo guardar la causa.");
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (j: Juicio, estado: EstadoJuicio) => {
    try {
      await legalRepository.updateJuicioEstado(j.id, estado);
      setItems((prev) => prev.map((x) => (x.id === j.id ? { ...x, estado } : x)));
      toast.success(`Causa "${j.caratulado}" → ${estado}.`);
    } catch (error) {
      console.error("Error actualizando juicio:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const filtered = items.filter((j) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return j.caratulado?.toLowerCase().includes(q) || j.contraparte?.toLowerCase().includes(q) || j.rol?.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const activas = items.filter((j) => j.estado === "Activa");
    const provisionTotal = activas.reduce((sum, j) => sum + (j.provision || 0), 0);
    return { total: items.length, activas: activas.length, provisionTotal };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <Gavel size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Causas</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <ShieldAlert size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Causas Activas</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.activas}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <Calendar size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Provisión Total</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : fmt(kpis.provisionTotal)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por caratulado, rol o contraparte…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[var(--primary)] text-white rounded-xl font-bold text-[13px] flex-shrink-0"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? "Cancelar" : "Nueva Causa"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          <div className="md:col-span-2">
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Caratulado</label>
            <input
              type="text"
              placeholder="Ej. Empresa X con Trabajador Y"
              value={form.caratulado}
              onChange={(e) => setForm((f) => ({ ...f, caratulado: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Materia</label>
            <select
              value={form.materia}
              onChange={(e) => setForm((f) => ({ ...f, materia: e.target.value as Materia }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Laboral">Laboral</option>
              <option value="Civil">Civil</option>
              <option value="Tributario">Tributario</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tribunal</label>
            <input
              type="text"
              value={form.tribunal}
              onChange={(e) => setForm((f) => ({ ...f, tribunal: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">RIT / ROL</label>
            <input
              type="text"
              value={form.rol}
              onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Contraparte</label>
            <input
              type="text"
              value={form.contraparte}
              onChange={(e) => setForm((f) => ({ ...f, contraparte: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Provisión (CLP)</label>
            <input
              type="number"
              value={form.provision ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, provision: Number(e.target.value) }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Inicio</label>
            <input
              type="date"
              value={form.fechaInicio}
              onChange={(e) => setForm((f) => ({ ...f, fechaInicio: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Próxima Audiencia</label>
            <input
              type="date"
              value={form.proximaAudiencia}
              onChange={(e) => setForm((f) => ({ ...f, proximaAudiencia: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Observaciones</label>
            <textarea
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              rows={2}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-white rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Causa
            </button>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Caratulado", "Materia", "Tribunal / Rol", "Próx. Audiencia", "Provisión", "Estado", ""].map((h) => (
                  <th key={h} className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando causas...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((j) => (
                <tr key={j.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{j.caratulado}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{j.materia}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">
                    {j.tribunal}{j.rol ? ` · ${j.rol}` : ""}
                  </td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {j.proximaAudiencia ? new Date(j.proximaAudiencia).toLocaleDateString("es-CL") : "—"}
                  </td>
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)] font-mono">{fmt(j.provision || 0)}</td>
                  <td className="px-6 py-4">
                    <select
                      value={j.estado}
                      onChange={(e) => cambiarEstado(j, e.target.value as EstadoJuicio)}
                      className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent ${
                        j.estado === "Activa"
                          ? "text-amber-600 border-amber-500/20"
                          : j.estado === "Terminada"
                          ? "text-emerald-600 border-emerald-500/20"
                          : "text-zinc-500 border-zinc-500/20"
                      }`}
                    >
                      <option value="Activa">Activa</option>
                      <option value="Terminada">Terminada</option>
                      <option value="Archivada">Archivada</option>
                    </select>
                  </td>
                  <td className="px-6 py-4" />
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {items.length === 0
                ? "No hay causas legales registradas."
                : "No se encontraron resultados con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Juicios y Demandas</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Estado de causas laborales o civiles y provisiones legales.</p>
        </div>
        <JuiciosModule />
      </div>
    </LocalErrorBoundary>
  );
}
