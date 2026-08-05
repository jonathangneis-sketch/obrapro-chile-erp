"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { Scale, Search, Plus, X, Loader2, AlertTriangle, FileCheck } from "lucide-react";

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

type TipoContrato = "Consorcio" | "Promesa de Compraventa" | "Arriendo" | "Mandato" | "Otro";
type EstadoContrato = "Vigente" | "Terminado";

interface Contrato {
  id: string;
  organizationId: string;
  tipo: TipoContrato;
  contraparte: string;
  fechaFirma: string;
  fechaVencimiento: string;
  monto: number;
  moneda: "UF" | "CLP";
  estado: EstadoContrato;
  observaciones: string;
}

const fmt = (n: number, moneda: "UF" | "CLP") =>
  moneda === "UF"
    ? `${new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(n)} UF`
    : new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

const hoy = () => new Date().toISOString().slice(0, 10);

function ContratosModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Contrato>>({
    tipo: "Consorcio",
    contraparte: "",
    fechaFirma: hoy(),
    fechaVencimiento: "",
    monto: undefined,
    moneda: "UF",
    estado: "Vigente",
    observaciones: "",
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
      const docs = await legalRepository.listContratos<Contrato>(organizationId);
      setItems(docs);
    } catch (error) {
      console.error("Error cargando contratos:", error);
      toast.error("No se pudieron cargar los contratos corporativos.");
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
    if (!form.contraparte || !form.monto || form.monto <= 0) {
      toast.error("Completa contraparte y monto antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      await legalRepository.saveContrato(organizationId, form);
      toast.success("Contrato registrado.");
      setShowForm(false);
      setForm({
        tipo: "Consorcio",
        contraparte: "",
        fechaFirma: hoy(),
        fechaVencimiento: "",
        monto: undefined,
        moneda: "UF",
        estado: "Vigente",
        observaciones: "",
      });
      cargar();
    } catch (error) {
      console.error("Error guardando contrato:", error);
      toast.error("No se pudo guardar el contrato.");
    } finally {
      setSaving(false);
    }
  };

  const marcarTerminado = async (c: Contrato) => {
    try {
      await legalRepository.updateContratoEstado(c.id, "Terminado");
      setItems((prev) => prev.map((x) => (x.id === c.id ? { ...x, estado: "Terminado" } : x)));
      toast.success(`Contrato con ${c.contraparte} marcado como terminado.`);
    } catch (error) {
      console.error("Error actualizando contrato:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const filtered = items.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.contraparte?.toLowerCase().includes(q) || c.tipo?.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const vigentes = items.filter((c) => c.estado === "Vigente");
    const porVencer = vigentes.filter((c) => {
      if (!c.fechaVencimiento) return false;
      const dias = (new Date(c.fechaVencimiento).getTime() - Date.now()) / 86400000;
      return dias >= 0 && dias <= 60;
    }).length;
    return { total: items.length, vigentes: vigentes.length, porVencer };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Scale size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Contratos</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <FileCheck size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Vigentes</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.vigentes}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Vencen en 60 días</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.porVencer}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por contraparte o tipo…"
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
          {showForm ? "Cancelar" : "Nuevo Contrato"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tipo</label>
            <select
              value={form.tipo}
              onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value as TipoContrato }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Consorcio">Consorcio</option>
              <option value="Promesa de Compraventa">Promesa de Compraventa</option>
              <option value="Arriendo">Arriendo</option>
              <option value="Mandato">Mandato</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Contraparte</label>
            <input
              type="text"
              value={form.contraparte}
              onChange={(e) => setForm((f) => ({ ...f, contraparte: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Monto</label>
              <input
                type="number"
                step="0.01"
                value={form.monto ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, monto: Number(e.target.value) }))}
                className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                required
              />
            </div>
            <div>
              <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Moneda</label>
              <select
                value={form.moneda}
                onChange={(e) => setForm((f) => ({ ...f, moneda: e.target.value as "UF" | "CLP" }))}
                className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              >
                <option value="UF">UF</option>
                <option value="CLP">CLP</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Firma</label>
            <input
              type="date"
              value={form.fechaFirma}
              onChange={(e) => setForm((f) => ({ ...f, fechaFirma: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Vencimiento (opcional)</label>
            <input
              type="date"
              value={form.fechaVencimiento}
              onChange={(e) => setForm((f) => ({ ...f, fechaVencimiento: e.target.value }))}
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
              Guardar Contrato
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
                {["Tipo", "Contraparte", "Firma", "Vencimiento", "Monto", "Estado", ""].map((h) => (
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
                    Cargando contratos...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((c) => (
                <tr key={c.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{c.tipo}</td>
                  <td className="px-6 py-4 text-[13px] text-[var(--text-secondary)]">{c.contraparte}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {c.fechaFirma ? new Date(c.fechaFirma).toLocaleDateString("es-CL") : "—"}
                  </td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {c.fechaVencimiento ? new Date(c.fechaVencimiento).toLocaleDateString("es-CL") : "Indefinido"}
                  </td>
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)] font-mono">{fmt(c.monto, c.moneda)}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                      c.estado === "Vigente"
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                        : "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
                    }`}>
                      {c.estado}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {c.estado === "Vigente" && (
                      <button
                        onClick={() => marcarTerminado(c)}
                        className="px-3 py-1.5 border-2 border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] rounded-lg text-[11px] font-bold transition-colors"
                      >
                        Marcar Terminado
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {items.length === 0
                ? "Todavía no hay contratos corporativos registrados."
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
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Contratos Corporativos</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Repositorio de contratos de consorcios, promesas de compraventa y acuerdos corporativos.</p>
        </div>
        <ContratosModule />
      </div>
    </LocalErrorBoundary>
  );
}
