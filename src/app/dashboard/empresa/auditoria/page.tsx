"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { motion } from "framer-motion";
import { empresaRepository } from "@/lib/repositories/EmpresaRepository";
import { ShieldAlert, Search, Plus, X, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";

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

type TipoAuditoria = "Calidad ISO 9001" | "Seguridad" | "Financiera" | "Cumplimiento Normativo";
type Resultado = "Conforme" | "No Conforme" | "Con Observaciones";

interface AuditoriaInterna {
  id: string;
  organizationId: string;
  area: string;
  tipoAuditoria: TipoAuditoria;
  fecha: string;
  responsable: string;
  hallazgos: string;
  resultado: Resultado;
}

const hoy = () => fechaISOLocal();

function AuditoriaModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<AuditoriaInterna[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<AuditoriaInterna>>({
    area: "",
    tipoAuditoria: "Calidad ISO 9001",
    fecha: hoy(),
    responsable: "",
    hallazgos: "",
    resultado: "Con Observaciones",
  });

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const docs = await empresaRepository.listAuditoriasInternas<AuditoriaInterna>(organizationId);
      setItems(docs.sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")));
    } catch (error) {
      console.error("Error cargando auditorías internas:", error);
      toast.error("No se pudieron cargar las auditorías internas.");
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
    if (!form.area || !form.hallazgos) {
      toast.error("Completa el área y los hallazgos antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      await empresaRepository.saveAuditoriaInterna(organizationId, form);
      toast.success("Auditoría registrada.");
      setShowForm(false);
      setForm({ area: "", tipoAuditoria: "Calidad ISO 9001", fecha: hoy(), responsable: "", hallazgos: "", resultado: "Con Observaciones" });
      cargar();
    } catch (error) {
      console.error("Error guardando auditoría:", error);
      toast.error("No se pudo guardar la auditoría.");
    } finally {
      setSaving(false);
    }
  };

  const cambiarResultado = async (a: AuditoriaInterna, resultado: Resultado) => {
    try {
      await empresaRepository.updateAuditoriaInternaResultado(a.id, resultado);
      setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, resultado } : x)));
      toast.success(`Auditoría de ${a.area} → ${resultado}.`);
    } catch (error) {
      console.error("Error actualizando auditoría:", error);
      toast.error("No se pudo actualizar el resultado.");
    }
  };

  const filtered = items.filter((a) => {
    if (!search) return true;
    return a.area?.toLowerCase().includes(search.toLowerCase());
  });

  const kpis = useMemo(() => {
    const conformes = items.filter((a) => a.resultado === "Conforme").length;
    const noConformes = items.filter((a) => a.resultado === "No Conforme").length;
    return { total: items.length, conformes, noConformes };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-4 @xl:gap-6">
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] flex items-center justify-center">
              <ShieldAlert size={24} />
            </div>
            <div className="min-w-0">
              <p className="break-words text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Auditorías</p>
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
              <p className="break-words text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Conformes</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.conformes}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <div className="min-w-0">
              <p className="break-words text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">No Conformes</p>
              <p className="text-3xl font-black text-[var(--status-warning)] tracking-tight mt-1">{loading ? "—" : kpis.noConformes}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col @2xl:flex-row gap-4 items-start @2xl:items-center justify-between">
        <div className="relative w-full @2xl:w-96 @2xl:max-w-[60%]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por área…"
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
          {showForm ? "Cancelar" : "Nueva Auditoría"}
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
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Área Auditada</label>
            <input
              type="text"
              value={form.area}
              onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tipo de Auditoría</label>
            <select
              value={form.tipoAuditoria}
              onChange={(e) => setForm((f) => ({ ...f, tipoAuditoria: e.target.value as TipoAuditoria }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Calidad ISO 9001">Calidad ISO 9001</option>
              <option value="Seguridad">Seguridad</option>
              <option value="Financiera">Financiera</option>
              <option value="Cumplimiento Normativo">Cumplimiento Normativo</option>
            </select>
          </div>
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
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Responsable</label>
            <input
              type="text"
              value={form.responsable}
              onChange={(e) => setForm((f) => ({ ...f, responsable: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2">
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Hallazgos</label>
            <input
              type="text"
              value={form.hallazgos}
              onChange={(e) => setForm((f) => ({ ...f, hallazgos: e.target.value }))}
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
              Guardar Auditoría
            </button>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Área", "Tipo", "Fecha", "Responsable", "Hallazgos", "Resultado"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando auditorías...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((a) => (
                <tr key={a.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{a.area}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{a.tipoAuditoria}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {formatFechaCL(a.fecha)}
                  </td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{a.responsable || "—"}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] max-w-xs truncate">{a.hallazgos}</td>
                  <td className="px-6 py-4">
                    <select
                      value={a.resultado}
                      onChange={(e) => cambiarResultado(a, e.target.value as Resultado)}
                      className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent ${
                        a.resultado === "Conforme"
                          ? "text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                          : a.resultado === "No Conforme"
                          ? "text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]"
                          : "text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                      }`}
                    >
                      <option value="Conforme">Conforme</option>
                      <option value="Con Observaciones">Con Observaciones</option>
                      <option value="No Conforme">No Conforme</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {items.length === 0
                ? "No hay auditorías internas registradas."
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
      <div className="p-4 @xl:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <div className="mb-6 @xl:mb-8">
          <h1 className="break-words text-2xl @md:text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Auditoría Interna</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Reportes de control de calidad y cumplimiento normativo.</p>
        </div>
        <AuditoriaModule />
      </div>
    </LocalErrorBoundary>
  );
}
