"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { FileSignature, AlertCircle, Clock, Search, Plus, Loader2, FileText } from "lucide-react";
import { motion } from "framer-motion";
import ContratoFormModal from "@/components/rrhh/ContratoFormModal";
import type { ContratoTrabajo } from "@/types/rrhh";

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

const TIPO_LABEL: Record<ContratoTrabajo["tipoContrato"], string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo Fijo",
  por_faena: "Por Faena",
  subcontrato: "Subcontrato",
};

function ContratosModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const data = await RRHHDocumentosRepository.listContratos<ContratoTrabajo>(organizationId);
      setContratos(data);
    } catch (error) {
      console.error("Error cargando contratos:", error);
      toast.error("No se pudieron cargar los contratos.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const kpis = useMemo(() => {
    const en30dias = Date.now() + 30 * 24 * 60 * 60 * 1000;
    const vigentes = contratos.filter((c) => !c.fechaTermino || c.fechaTermino.toMillis() >= Date.now()).length;
    const porVencer = contratos.filter(
      (c) => c.fechaTermino && c.fechaTermino.toMillis() >= Date.now() && c.fechaTermino.toMillis() <= en30dias,
    ).length;
    const sinFirma = contratos.filter((c) => !c.firmado).length;
    const sinPrevired = contratos.filter((c) => !c.codigoPrevired).length;
    return { vigentes, porVencer, sinFirma, sinPrevired };
  }, [contratos]);

  const filtered = contratos.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.trabajadorNombre.toLowerCase().includes(q) || c.trabajadorRut.includes(q);
  });

  const estadoDe = (c: ContratoTrabajo): { label: string; cls: string } => {
    if (c.estadoContrato === "borrador") {
      return { label: "Borrador", cls: "bg-slate-500/10 text-slate-700 border-slate-500/20" };
    }
    if (c.estadoContrato === "finiquitado") {
      return { label: "Finiquitado", cls: "bg-rose-500/10 text-rose-600 border-rose-500/20" };
    }
    if (c.estadoContrato === "terminado") {
      return { label: "Terminado", cls: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20" };
    }
    if (c.fechaTermino && c.fechaTermino.toMillis() < Date.now()) {
      return { label: "Terminado", cls: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20" };
    }
    if (c.fechaTermino && c.fechaTermino.toMillis() <= Date.now() + 30 * 24 * 60 * 60 * 1000) {
      return { label: "Próximo a Vencer", cls: "bg-amber-500/10 text-amber-600 border-amber-500/20" };
    }
    return { label: "Vigente", cls: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" };
  };

  return (
    <>
      <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">

        {/* HEADER BENTO KPIs — reales, sobre contratos cargados */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20 shadow-inner">
                <FileSignature size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Contratos Vigentes</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora tracking-tight text-[var(--text-primary)]">{loading ? "—" : kpis.vigentes}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-amber-500/20 shadow-sm relative overflow-hidden group">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20 shadow-inner">
                <Clock size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Próximos a Vencer (30d)</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora text-amber-500 tracking-tight">{loading ? "—" : kpis.porVencer}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-rose-500/20 shadow-sm relative overflow-hidden group">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center border border-rose-500/20 shadow-inner">
                <AlertCircle size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-rose-500/80">Sin Firma</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora text-rose-500 tracking-tight">{loading ? "—" : kpis.sinFirma}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
            <div className="flex items-center gap-5 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-[var(--bg-base)] text-[var(--text-secondary)] flex items-center justify-center border border-[var(--border-subtle)] shadow-inner">
                <FileText size={26} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Falta Código Previred</p>
                <div className="flex items-end gap-2 mt-1">
                  <p className="text-4xl font-black font-sora text-[var(--text-primary)] tracking-tight">{loading ? "—" : kpis.sinPrevired}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar por trabajador, RUT o cargo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm text-[var(--text-primary)]"
            />
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            disabled={!organizationId}
            className="shrink-0 flex items-center gap-2 bg-[var(--primary)] hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl px-6 py-3 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all"
          >
            <Plus size={18} strokeWidth={2.5} />
            Generar Contrato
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
                  {["Trabajador", "Condición Legal", "Previred", "Inicio", "Fin", "Estado"].map((h) => (
                    <th key={h} className="px-8 py-5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={6} className="px-8 py-10 text-center text-[var(--text-muted)]">
                      <Loader2 size={18} className="animate-spin inline-block mr-2" />
                      Cargando contratos...
                    </td>
                  </tr>
                )}
                {!loading && filtered.map((c) => {
                  const estado = estadoDe(c);
                  return (
                    <tr key={c.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center font-bold text-[14px] text-[var(--text-secondary)]">
                            {c.trabajadorNombre.charAt(0)}
                          </div>
                          <div>
                            <p className="text-[14px] font-bold text-[var(--text-primary)]">{c.trabajadorNombre}</p>
                            <p className="text-[12px] font-mono text-[var(--text-muted)] mt-0.5">{c.trabajadorRut}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <p className="text-[14px] font-bold text-[var(--text-primary)]">{c.cargo}</p>
                        <p className="text-[12px] font-medium text-[var(--text-secondary)] mt-0.5">{TIPO_LABEL[c.tipoContrato]}</p>
                      </td>
                      <td className="px-8 py-6 text-[13px] text-[var(--text-secondary)] font-mono">
                        {c.codigoPrevired || "—"}
                      </td>
                      <td className="px-8 py-6 text-[13px] text-[var(--text-secondary)] font-mono">
                        {c.fechaInicio?.toDate().toLocaleDateString("es-CL")}
                      </td>
                      <td className="px-8 py-6 text-[13px] text-[var(--text-secondary)] font-mono">
                        {c.fechaTermino ? c.fechaTermino.toDate().toLocaleDateString("es-CL") : "—"}
                      </td>
                      <td className="px-8 py-6">
                        <span className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] rounded-lg border ${estado.cls}`}>
                          {estado.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!loading && filtered.length === 0 && (
              <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
                {contratos.length === 0
                  ? "Todavía no hay contratos generados."
                  : "No se encontraron contratos con esos filtros."}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      <ContratoFormModal
        isOpen={isModalOpen}
        organizationId={organizationId}
        onClose={() => setIsModalOpen(false)}
        onSaved={cargar}
      />
    </>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Contratos y Anexos</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Generación automática de documentos legales y gestión de firmas.</p>
        </div>
        <ContratosModule />
      </div>
    </LocalErrorBoundary>
  );
}
