"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { esFechaVencida } from "@/lib/utils/fechaChile";
import { motion } from "framer-motion";
import { empresaRepository } from "@/lib/repositories/EmpresaRepository";
import { Target, Search, Plus, X, Loader2, TrendingUp, CheckCircle2 } from "lucide-react";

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

type Categoria = "Financiero" | "Comercial" | "Operacional" | "Personas";
type EstadoObjetivo = "En Curso" | "Cumplido" | "Atrasado";

interface Objetivo {
  id: string;
  organizationId: string;
  titulo: string;
  categoria: Categoria;
  metaValor: number;
  valorActual: number;
  unidad: string;
  fechaLimite: string;
  estado: EstadoObjetivo;
}

function EstrategiaModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Objetivo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Objetivo>>({
    titulo: "",
    categoria: "Comercial",
    metaValor: undefined,
    valorActual: 0,
    unidad: "%",
    fechaLimite: "",
    estado: "En Curso",
  });

  const cargar = useCallback(async () => {
    // Esperar a que el ID token tenga los custom claims sincronizados.
    // Si authLoading aún es true o no hay sesión, el claim organizationId
    // del token puede no haberse propagado aún → Firestore rechaza la query.
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const docs = await empresaRepository.listObjetivos<Objetivo>(organizationId);
      setItems(docs);
    } catch (error) {
      console.error("Error cargando objetivos:", error);
      toast.error("No se pudieron cargar los objetivos estratégicos.");
    } finally {
      setLoading(false);
    }
  }, [authLoading, organizationId, isAnonymous]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) return;
    if (!form.titulo || !form.metaValor) {
      toast.error("Completa el título y la meta antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      await empresaRepository.saveObjetivo(organizationId, { ...form, valorActual: form.valorActual ?? 0 });
      toast.success("Objetivo registrado.");
      setShowForm(false);
      setForm({
        titulo: "",
        categoria: "Comercial",
        metaValor: undefined,
        valorActual: 0,
        unidad: "%",
        fechaLimite: "",
        estado: "En Curso",
      });
      cargar();
    } catch (error) {
      console.error("Error guardando objetivo:", error);
      toast.error("No se pudo guardar el objetivo.");
    } finally {
      setSaving(false);
    }
  };

  const actualizarAvance = async (o: Objetivo, valorActual: number) => {
    const estado: EstadoObjetivo =
      valorActual >= o.metaValor
        ? "Cumplido"
        : o.fechaLimite && esFechaVencida(o.fechaLimite)
        ? "Atrasado"
        : "En Curso";
    try {
      await empresaRepository.updateObjetivoAvance(o.id, valorActual, estado);
      setItems((prev) => prev.map((x) => (x.id === o.id ? { ...x, valorActual, estado } : x)));
    } catch (error) {
      console.error("Error actualizando avance:", error);
      toast.error("No se pudo actualizar el avance.");
    }
  };

  const filtered = items.filter((o) => {
    if (!search) return true;
    return o.titulo?.toLowerCase().includes(search.toLowerCase());
  });

  const kpis = useMemo(() => {
    const cumplidos = items.filter((o) => o.estado === "Cumplido").length;
    const atrasados = items.filter((o) => o.estado === "Atrasado").length;
    return { total: items.length, cumplidos, atrasados };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center">
              <Target size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Objetivos Activos</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Cumplidos</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.cumplidos}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <TrendingUp size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">Atrasados</p>
              <p className="text-3xl font-black text-[var(--status-warning)] tracking-tight mt-1">{loading ? "—" : kpis.atrasados}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar objetivo…"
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
          {showForm ? "Cancelar" : "Nuevo Objetivo"}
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
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Título del Objetivo</label>
            <input
              type="text"
              placeholder="Ej. Aumentar ventas trimestrales"
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Categoría</label>
            <select
              value={form.categoria}
              onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value as Categoria }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Financiero">Financiero</option>
              <option value="Comercial">Comercial</option>
              <option value="Operacional">Operacional</option>
              <option value="Personas">Personas</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Meta</label>
            <input
              type="number"
              value={form.metaValor ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, metaValor: Number(e.target.value) }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Unidad</label>
            <input
              type="text"
              placeholder="%, UF, unidades…"
              value={form.unidad}
              onChange={(e) => setForm((f) => ({ ...f, unidad: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha Límite</label>
            <input
              type="date"
              value={form.fechaLimite}
              onChange={(e) => setForm((f) => ({ ...f, fechaLimite: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Objetivo
            </button>
          </div>
        </motion.form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {loading && (
          <div className="col-span-2 py-10 text-center text-[var(--text-muted)]">
            <Loader2 size={18} className="animate-spin inline-block mr-2" />
            Cargando objetivos...
          </div>
        )}
        {!loading && filtered.map((o) => {
          const pct = o.metaValor > 0 ? Math.min(100, Math.round((o.valorActual / o.metaValor) * 100)) : 0;
          return (
            <motion.div
              key={o.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{o.categoria}</span>
                  <h3 className="text-[15px] font-bold text-[var(--text-primary)] mt-0.5">{o.titulo}</h3>
                </div>
                <span className={`px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider rounded-md border ${
                  o.estado === "Cumplido"
                    ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                    : o.estado === "Atrasado"
                    ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]"
                    : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                }`}>
                  {o.estado}
                </span>
              </div>
              <div className="mb-2 flex items-center justify-between text-[12px] text-[var(--text-secondary)] font-mono">
                <span>{o.valorActual} / {o.metaValor} {o.unidad}</span>
                <span>{pct}%</span>
              </div>
              <div className="w-full h-2 bg-[var(--bg-elevated)] rounded-full overflow-hidden mb-4">
                <div className="h-full bg-[var(--primary)] rounded-full transition-all" style={{ width: `${pct}%` }} />
              </div>
              <input
                type="number"
                defaultValue={o.valorActual}
                onBlur={(e) => {
                  const val = Number(e.target.value);
                  if (val !== o.valorActual) actualizarAvance(o, val);
                }}
                className="w-full px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-[12px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                placeholder="Actualizar valor actual…"
              />
            </motion.div>
          );
        })}
      </div>
      {!loading && filtered.length === 0 && (
        <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
          {items.length === 0
            ? "No hay objetivos estratégicos registrados."
            : "No se encontraron resultados con esos filtros."}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Estrategia y Metas</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">OKRs, KPIs de la compañía y planificación estratégica.</p>
        </div>
        <EstrategiaModule />
      </div>
    </LocalErrorBoundary>
  );
}
