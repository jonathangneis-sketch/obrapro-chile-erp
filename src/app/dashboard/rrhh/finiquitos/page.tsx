"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Finiquito } from "@/types/rrhh";
import { FileWarning, HandCoins, UserMinus, Search, Plus, Loader2, Download, Send, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import FiniquitoFormModal from "@/components/rrhh/FiniquitoFormModal";
import FiniquitoMasivoModal from "@/components/rrhh/FiniquitoMasivoModal";

/**
 * Descarga el PDF oficial del finiquito desde el servidor.
 *
 * El endpoint `/api/rrhh/finiquitos/[id]/pdf` genera el documento con
 * @react-pdf/renderer en Node, lo archiva en Firebase Storage y lo devuelve
 * via streaming autenticado. Nunca se genera nada en el navegador.
 */
async function descargarFiniquitoPDF(finiquitoId: string, rut: string): Promise<void> {
  const res = await fetch(`/api/rrhh/finiquitos/${encodeURIComponent(finiquitoId)}/pdf`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as any).error ?? `Error ${res.status}`);
  }
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `Finiquito_${rut}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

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

const CAUSAL_LABEL: Record<Finiquito["causal"], string> = {
  "159_1": "Art. 159 N°1 (Mutuo acuerdo)",
  "159_2": "Art. 159 N°2 (Renuncia voluntaria)",
  "159_4": "Art. 159 N°4 (Vencimiento plazo)",
  "159_5": "Art. 159 N°5 (Conclusión trabajo/servicio — fin de obra o faena)",
  "160": "Art. 160 (Caducidad)",
  "161": "Art. 161 (Necesidades empresa)",
};

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

// jsPDF eliminado — generación de PDFs centralizada en el servidor.
// Ver: /api/rrhh/finiquitos/[id]/pdf → finiquitoPdfService.ts

function FiniquitosModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [finiquitos, setFiniquitos] = useState<Finiquito[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showMasivo, setShowMasivo] = useState(false);
  const [trabajadoresMap, setTrabajadoresMap] = useState<Record<string, { nombres: string; apellidos: string; rut: string }>>({});
  const [descargando, setDescargando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const [data, trabs] = await Promise.all([
        rrhhDocumentosApplicationService.listFiniquitos<Finiquito>(organizationId),
        rrhhDocumentosApplicationService.listTrabajadores(organizationId),
      ]);
      setFiniquitos(data);
      const tMap: Record<string, { nombres: string; apellidos: string; rut: string }> = {};
      for (const t of trabs) tMap[t.id] = { nombres: t.nombres, apellidos: t.apellidos, rut: t.rut };
      setTrabajadoresMap(tMap);
    } catch (error) {
      console.error("Error cargando finiquitos:", error);
      toast.error("No se pudieron cargar los finiquitos.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const kpis = useMemo(() => {
    const now = new Date();
    const esteMes = finiquitos.filter((f) => {
      const d = f.fechaTermino?.toDate();
      return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    const pendientesFirma = finiquitos.filter((f) => !f.firmado).length;
    const totalIndemnizaciones = finiquitos.reduce((sum, f) => sum + (f.indemnizacion || 0), 0);
    return { esteMes, pendientesFirma, totalIndemnizaciones };
  }, [finiquitos]);

  const filtered = finiquitos.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return f.trabajadorId.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* HEADER BENTO KPIs — reales, sobre finiquitos cargados */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <UserMinus size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Finiquitos Este Mes</p>
              <p className="text-3xl font-black tracking-tight mt-1 text-[var(--text-primary)]">{loading ? "—" : kpis.esteMes}</p>
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <HandCoins size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Indemnizaciones Totales</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : fmt(kpis.totalIndemnizaciones)}</p>
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-rose-500/20 shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <FileWarning size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-rose-500/80">Pendientes de Firma</p>
              <p className="text-3xl font-black text-rose-500 tracking-tight mt-1">{loading ? "—" : kpis.pendientesFirma}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por trabajador…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setShowMasivo(true)}
            disabled={!organizationId}
            title="Finiquita de una vez a toda la dotación activa de una obra que está cerrando"
            className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] disabled:opacity-50 text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-xl px-5 py-2.5 text-[13px] font-bold shadow-sm transition-all"
          >
            <UserMinus size={16} />
            Finiquito Masivo por Obra
          </button>
          <button
            onClick={() => setShowForm(true)}
            disabled={!organizationId}
            className="flex items-center gap-2 bg-[var(--primary)] hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl px-5 py-2.5 text-[13px] font-bold shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={16} strokeWidth={3} />
            Calcular Finiquito
          </button>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Trabajador ID", "Causal Término", "Fecha", "Total a Pagar", "Estado", ""].map((h) => (
                  <th key={h} className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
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
                    Cargando finiquitos...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((f) => {
                const trabajador = trabajadoresMap[f.trabajadorId];
                const nombreMostrar = trabajador ? `${trabajador.nombres} ${trabajador.apellidos}` : f.trabajadorId;
                
                return (
                  <tr key={f.id} className="group border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
                        {nombreMostrar}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-[12px] font-semibold text-[var(--text-primary)]">{CAUSAL_LABEL[f.causal]}</td>
                    <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                      {f.fechaTermino?.toDate().toLocaleDateString("es-CL")}
                    </td>
                    <td className="px-6 py-4 text-[12px] text-emerald-500 font-bold font-mono">{fmt(f.total)}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                        f.firmado
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      }`}>
                        {f.firmado ? "Firmado" : "Pendiente Firma"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          disabled={descargando === f.id}
                          onClick={async () => {
                            const t = trabajadoresMap[f.trabajadorId];
                            setDescargando(f.id);
                            const p = descargarFiniquitoPDF(f.id, t?.rut ?? f.trabajadorId);
                            toast.promise(p, {
                              loading: "Generando documento oficial...",
                              success: "PDF descargado y archivado",
                              error: (e: Error) => e.message ?? "Error al generar",
                            });
                            p.finally(() => setDescargando(null));
                          }}
                          title="Descargar PDF oficial (generado en el servidor)"
                          className="p-1.5 rounded-md hover:bg-blue-50 text-blue-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
                        >
                          {descargando === f.id
                            ? <Loader2 size={16} className="animate-spin" />
                            : <Download size={16} />}
                        </button>
                        {!f.firmado && !f.firmadaEn && (
                          <button
                            disabled
                            title="Envío para firma no disponible: aún no hay integración de firma electrónica. Descarga el PDF y ratifícalo ante ministro de fe (Art. 177 CT)."
                            className="p-1.5 rounded-md text-[var(--text-muted)] opacity-40 cursor-not-allowed"
                          >
                            <Send size={16}/>
                          </button>
                        )}
                        {(f.firmado || f.firmadaEn) && (
                          <span title={`Firmado el ${f.firmadaEn ? new Date(f.firmadaEn).toLocaleDateString() : 'N/A'}`} className="p-1.5 text-emerald-500">
                            <CheckCircle2 size={16}/>
                          </span>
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
              {finiquitos.length === 0
                ? "Todavía no hay finiquitos calculados."
                : "No se encontraron finiquitos con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>

      <FiniquitoFormModal
        isOpen={showForm}
        organizationId={organizationId}
        onClose={() => setShowForm(false)}
        onSaved={cargar}
      />
      <FiniquitoMasivoModal
        isOpen={showMasivo}
        organizationId={organizationId}
        onClose={() => setShowMasivo(false)}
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
        <FiniquitosModule />
      </div>
    </LocalErrorBoundary>
  );
}
