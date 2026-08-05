"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { procesarAlertasGarantias, resumirAlertas, type AlertaVencimiento } from "@/lib/services/alertasVencimientoService";
import { uploadLegalDoc } from "@/lib/services/storageService";
import { Shield, Search, Plus, X, Loader2, AlertTriangle, Landmark, Bell, FileText, ExternalLink } from "lucide-react";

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

type TipoGarantia = "Boleta Fiel Cumplimiento" | "Boleta Anticipo" | "Boleta Correcta Ejecución" | "Seguro";
type EstadoGarantia = "Vigente" | "Devuelta";

interface Garantia {
  id: string;
  organizationId: string;
  tipo: TipoGarantia;
  beneficiario: string;
  entidadEmisora: string;
  monto: number;
  moneda: "UF" | "CLP";
  fechaEmision: string;
  fechaVencimiento: string;
  estado: EstadoGarantia;
  urlDocumento?: string;
}

const fmt = (n: number, moneda: "UF" | "CLP") =>
  moneda === "UF"
    ? `${new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(n)} UF`
    : new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

const hoy = () => new Date().toISOString().slice(0, 10);

function GarantiasModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Garantia[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Garantia>>({
    tipo: "Boleta Fiel Cumplimiento",
    beneficiario: "",
    entidadEmisora: "",
    monto: undefined,
    moneda: "UF",
    fechaEmision: hoy(),
    fechaVencimiento: "",
    estado: "Vigente",
  });
  const [file, setFile] = useState<File | null>(null);

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const docs = await legalRepository.listGarantias(organizationId);
      setItems(docs as Garantia[]);
    } catch (error) {
      console.error("Error cargando garantías:", error);
      toast.error("No se pudieron cargar las pólizas y garantías.");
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
    if (!form.beneficiario || !form.monto || form.monto <= 0 || !form.fechaVencimiento) {
      toast.error("Completa beneficiario, monto y fecha de vencimiento.");
      return;
    }
    setSaving(true);
    try {
      const savedGarantia = await legalRepository.saveGarantia(organizationId, form);
      
      if (file) {
        try {
          const url = await uploadLegalDoc(organizationId, "garantias", savedGarantia.id, file);
          await legalRepository.updateGarantia(savedGarantia.id, { urlDocumento: url });
        } catch (uploadError) {
          console.error("Error subiendo el documento adjunto:", uploadError);
          toast.error("La garantía se guardó, pero falló la subida del documento adjunto.");
        }
      }

      toast.success("Garantía registrada.");
      setShowForm(false);
      setForm({
        tipo: "Boleta Fiel Cumplimiento",
        beneficiario: "",
        entidadEmisora: "",
        monto: undefined,
        moneda: "UF",
        fechaEmision: hoy(),
        fechaVencimiento: "",
        estado: "Vigente",
      });
      setFile(null);
      cargar();
    } catch (error) {
      console.error("Error guardando garantía:", error);
      toast.error("No se pudo guardar la garantía.");
    } finally {
      setSaving(false);
    }
  };

  const marcarDevuelta = async (g: Garantia) => {
    try {
      await legalRepository.updateGarantiaEstado(g.id, "Devuelta");
      setItems((prev) => prev.map((x) => (x.id === g.id ? { ...x, estado: "Devuelta" } : x)));
      toast.success(`Garantía de ${g.beneficiario} marcada como devuelta.`);
    } catch (error) {
      console.error("Error actualizando garantía:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const estadoVisual = (g: Garantia): { label: string; cls: string } => {
    if (g.estado === "Devuelta") return { label: "Devuelta", cls: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20" };
    const dias = (new Date(g.fechaVencimiento).getTime() - Date.now()) / 86400000;
    if (dias < 0) return { label: "Vencida", cls: "bg-red-500/10 text-red-500 border-red-500/20" };
    if (dias <= 60) return { label: "Por Vencer", cls: "bg-amber-500/10 text-amber-600 border-amber-500/20" };
    return { label: "Vigente", cls: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" };
  };

  const filtered = items.filter((g) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return g.beneficiario?.toLowerCase().includes(q) || g.entidadEmisora?.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const vigentes = items.filter((g) => g.estado === "Vigente");
    const porVencer = vigentes.filter((g) => {
      const dias = (new Date(g.fechaVencimiento).getTime() - Date.now()) / 86400000;
      return dias >= 0 && dias <= 60;
    }).length;
    return { total: items.length, vigentes: vigentes.length, porVencer };
  }, [items]);

  // Motor de alertas de vencimiento — derivado de items, sin fetch adicional
  const alertas = useMemo(
    () => procesarAlertasGarantias(items),
    [items],
  );
  const resumenAlertas = useMemo(() => resumirAlertas(alertas), [alertas]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <Shield size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Garantías</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <Landmark size={24} />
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
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Alertas activas</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">
                {loading ? "—" : resumenAlertas.total}
              </p>
              {!loading && resumenAlertas.total > 0 && (
                <p className="text-[10px] text-amber-500/70 mt-0.5 font-semibold">
                  {resumenAlertas.vencidas > 0 && `${resumenAlertas.vencidas} vencida${resumenAlertas.vencidas !== 1 ? "s" : ""} · `}
                  {resumenAlertas.criticos > 0 && `${resumenAlertas.criticos} crítica${resumenAlertas.criticos !== 1 ? "s" : ""}  `}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Panel de Alertas de Vencimiento ─────────────────────────────────── */}
      {!loading && alertas.length > 0 && (
        <div className="bg-[var(--bg-surface)] border border-amber-500/20 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 mb-3">
            <Bell size={16} style={{ color: "var(--accent)" }} />
            <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-amber-500">
              Alertas de Vencimiento
            </p>
          </div>
          {alertas.map((alerta) => {
            const colorMap = {
              critico: { bg: "bg-red-500/8", border: "border-red-500/20", text: "text-red-500", badge: "bg-red-500/15 text-red-500" },
              urgente: { bg: "bg-orange-500/8", border: "border-orange-500/20", text: "text-orange-500", badge: "bg-orange-500/15 text-orange-500" },
              proximo: { bg: "bg-amber-500/8", border: "border-amber-500/20", text: "text-amber-600", badge: "bg-amber-500/15 text-amber-600" },
            };
            const c = colorMap[alerta.nivel];
            const diasLabel = alerta.vencida
              ? `Venció hace ${Math.abs(alerta.diasRestantes)} día${Math.abs(alerta.diasRestantes) !== 1 ? "s" : ""}`
              : alerta.diasRestantes === 0
              ? "Vence hoy"
              : `Vence en ${alerta.diasRestantes} día${alerta.diasRestantes !== 1 ? "s" : ""}`;
            return (
              <div
                key={alerta.docId}
                className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${c.bg} ${c.border}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AlertTriangle size={14} className={c.text} />
                  <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                    {alerta.descripcion}
                    {alerta.beneficiario !== "—" && (
                      <span className="text-[var(--text-muted)] font-normal"> — {alerta.beneficiario}</span>
                    )}
                  </span>
                </div>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${c.badge}`}>
                  {diasLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por beneficiario o banco…"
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
          {showForm ? "Cancelar" : "Nueva Garantía"}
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
              onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value as TipoGarantia }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Boleta Fiel Cumplimiento">Boleta Fiel Cumplimiento</option>
              <option value="Boleta Anticipo">Boleta Anticipo</option>
              <option value="Boleta Correcta Ejecución">Boleta Correcta Ejecución</option>
              <option value="Seguro">Seguro</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Beneficiario</label>
            <input
              type="text"
              value={form.beneficiario}
              onChange={(e) => setForm((f) => ({ ...f, beneficiario: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Banco / Aseguradora</label>
            <input
              type="text"
              value={form.entidadEmisora}
              onChange={(e) => setForm((f) => ({ ...f, entidadEmisora: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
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
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Emisión</label>
            <input
              type="date"
              value={form.fechaEmision}
              onChange={(e) => setForm((f) => ({ ...f, fechaEmision: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Vencimiento</label>
            <input
              type="date"
              value={form.fechaVencimiento}
              onChange={(e) => setForm((f) => ({ ...f, fechaVencimiento: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Documento Adjunto (PDF/Img)</label>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] file:mr-4 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:text-[11px] file:font-extrabold file:bg-[var(--primary)] file:text-white hover:file:bg-blue-600 file:cursor-pointer file:transition-colors"
            />
          </div>
          <div className="md:col-span-3 mt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-white rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Garantía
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
                {["Tipo", "Beneficiario", "Entidad", "Vencimiento", "Monto", "Estado", ""].map((h) => (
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
                    Cargando garantías...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((g) => {
                const ev = estadoVisual(g);
                return (
                  <tr key={g.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{g.tipo}</td>
                    <td className="px-6 py-4 text-[13px] text-[var(--text-secondary)]">{g.beneficiario}</td>
                    <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{g.entidadEmisora || "—"}</td>
                    <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                      {new Date(g.fechaVencimiento).toLocaleDateString("es-CL")}
                    </td>
                    <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)] font-mono">{fmt(g.monto, g.moneda)}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border ${ev.cls}`}>
                        {ev.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        {g.urlDocumento && (
                          <a
                            href={g.urlDocumento}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--primary)] rounded-lg transition-colors"
                            title="Ver documento adjunto"
                          >
                            <FileText size={16} />
                          </a>
                        )}
                        {g.estado === "Vigente" && (
                          <button
                            onClick={() => marcarDevuelta(g)}
                            className="px-3 py-1.5 border-2 border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] rounded-lg text-[11px] font-bold transition-colors"
                          >
                            Marcar Devuelta
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {items.length === 0
                ? "No hay pólizas ni boletas de garantía registradas."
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
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Pólizas y Garantías</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Control de vencimientos, renovaciones y montos de boletas de garantía.</p>
        </div>
        <GarantiasModule />
      </div>
    </LocalErrorBoundary>
  );
}
