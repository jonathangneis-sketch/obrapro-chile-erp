"use client";

import { CAUSAL_FINIQUITO_LABELS } from "@/lib/domain/hr/finiquitoCalculos";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Finiquito } from "@/types/rrhh";
import { FileWarning, HandCoins, UserMinus, Search, Plus, Loader2, Download, Send, CheckCircle2, Mail } from "lucide-react";
import { motion } from "framer-motion";
import { B2BPanel, B2BButton } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import FiniquitoFormModal from "@/components/rrhh/FiniquitoFormModal";
import FiniquitoMasivoModal from "@/components/rrhh/FiniquitoMasivoModal";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";

/**
 * Descarga el PDF oficial del finiquito desde el servidor.
 *
 * El endpoint `/api/rrhh/finiquitos/[id]/pdf` genera el documento con
 * @react-pdf/renderer en Node, lo archiva en Firebase Storage y lo devuelve
 * via streaming autenticado. Nunca se genera nada en el navegador.
 */
async function descargarFiniquitoPDF(finiquitoId: string, rut: string): Promise<void> {
  const res = await authFetch(`/api/rrhh/finiquitos/${encodeURIComponent(finiquitoId)}/pdf`);
  if (!res.ok) throw new Error(await mensajeDeError(res, `Error ${res.status}`));
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `Finiquito_${rut}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Avisa por correo al trabajador que su finiquito está disponible para revisión
 * y firma (Art. 177 CT). Devuelve el mensaje del servidor.
 */
async function notificarFiniquitoAlTrabajador(finiquitoId: string): Promise<string> {
  const res = await authFetch(`/api/rrhh/finiquitos/${encodeURIComponent(finiquitoId)}/notificar`, { method: "POST" });
  const body = (await res.json().catch(() => ({}))) as { error?: string; mensaje?: string };
  if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
  return body.mensaje ?? "Aviso enviado al trabajador.";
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
        <div className="p-6 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] rounded-md border border-[var(--status-error)]">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const CAUSAL_LABEL = CAUSAL_FINIQUITO_LABELS;

const fmt = formatCLP;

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
  const [notificando, setNotificando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const [data, trabs] = await Promise.all([
        rrhhDocumentosApplicationService.listFiniquitos<Finiquito>(organizationId),
        rrhhDocumentosApplicationService.listTrabajadores(organizationId),
      ]);
      // Más recientes primero (el repositorio no ordena para no exigir índice compuesto).
      setFiniquitos(
        [...data].sort(
          (a, b) => (b.fechaTermino?.toMillis?.() ?? 0) - (a.fechaTermino?.toMillis?.() ?? 0),
        ),
      );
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
    const totalIndemnizaciones = finiquitos.reduce((sum, f) => sum + (f.indemnizacion || 0) + (f.indemnizacionObraFaena || 0), 0);
    return { esteMes, pendientesFirma, totalIndemnizaciones };
  }, [finiquitos]);

  const filtered = finiquitos.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const t = trabajadoresMap[f.trabajadorId];
    const rut = t?.rut ?? f.trabajadorRut ?? "";
    const nombre = t ? `${t.nombres} ${t.apellidos}` : (f.trabajadorNombre ?? "");
    const texto = `${nombre} ${rut} ${CAUSAL_LABEL[f.causal] ?? ""}`.toLowerCase();
    // El RUT se busca también sin puntos ni guion.
    const soloRut = rut.replace(/[.\-\s]/g, "").toLowerCase();
    return texto.includes(q) || (soloRut !== "" && soloRut.includes(q.replace(/[.\-\s]/g, "")));
  });

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <EncabezadoPagina
        seccion="Recursos Humanos"
        icono={HandCoins}
        titulo="Finiquitos y Término de Contrato"
        descripcion="Cálculo legal, causales DT, indemnizaciones y emisión de finiquitos firmados."
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <B2BButton
              variant="outline"
              onClick={() => setShowMasivo(true)}
              disabled={!organizationId}
              title="Finiquita de una vez a toda la dotación activa de una obra que está cerrando"
            >
              <UserMinus size={16} />
              Finiquito Masivo
            </B2BButton>
            <B2BButton
              variant="primary"
              onClick={() => setShowForm(true)}
              disabled={!organizationId}
            >
              <Plus size={16} strokeWidth={3} />
              Calcular Finiquito
            </B2BButton>
          </div>
        }
      />

      {/* HEADER BENTO KPIs — reales, sobre finiquitos cargados */}
      <div className="grid grid-cols-1 @5xl:grid-cols-3 gap-6">
        <B2BPanel relleno="amplio" className="border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <UserMinus size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Finiquitos Este Mes</p>
              <p className="text-2xl @6xl:text-3xl font-black tracking-tight mt-1 text-[var(--text-primary)] tabular-nums truncate">{loading ? "—" : kpis.esteMes}</p>
            </div>
          </div>
        </B2BPanel>

        <B2BPanel relleno="amplio" className="border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <HandCoins size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">Indemnizaciones Totales</p>
              <p title={loading ? undefined : fmt(kpis.totalIndemnizaciones)} className="text-2xl @6xl:text-3xl font-black text-[var(--status-warning)] tracking-tight mt-1 tabular-nums truncate">{loading ? "—" : fmt(kpis.totalIndemnizaciones)}</p>
            </div>
          </div>
        </B2BPanel>

        <B2BPanel relleno="amplio" className="border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] shadow-sm relative overflow-hidden group">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] flex items-center justify-center">
              <FileWarning size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-error)_80%,transparent)]">Pendientes de Firma</p>
              <p className="text-2xl @6xl:text-3xl font-black text-[var(--status-error)] tracking-tight mt-1 tabular-nums truncate">{loading ? "—" : kpis.pendientesFirma}</p>
            </div>
          </div>
        </B2BPanel>
      </div>

      <div className="flex flex-col @5xl:flex-row items-start @5xl:items-center justify-between gap-4">
        <div className="relative w-full @5xl:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por nombre, RUT o causal…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <B2BButton
            variant="outline"
            onClick={() => setShowMasivo(true)}
            disabled={!organizationId}
            title="Finiquita de una vez a toda la dotación activa de una obra que está cerrando"
          >
            <UserMinus size={16} />
            Finiquito Masivo por Obra
          </B2BButton>
          <B2BButton
            variant="primary"
            onClick={() => setShowForm(true)}
            disabled={!organizationId}
          >
            <Plus size={16} strokeWidth={3} />
            Calcular Finiquito
          </B2BButton>
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <B2BPanel relleno="ninguno" className="overflow-hidden ">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Trabajador", "Causal Término", "Fecha", "Total a Pagar", "Estado", ""].map((h) => (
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
                const nombreMostrar = trabajador ? `${trabajador.nombres} ${trabajador.apellidos}` : (f.trabajadorNombre ?? f.trabajadorId);
                
                return (
                  <tr key={f.id} className="group border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
                        {nombreMostrar}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-[12px] font-semibold text-[var(--text-primary)]">{CAUSAL_LABEL[f.causal] ?? f.causal}</td>
                    <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                      {formatFechaCL(f.fechaTermino)}
                    </td>
                    <td className="px-6 py-4 text-[12px] text-[var(--status-success)] font-bold font-mono">{fmt(f.total)}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                        f.firmado
                          ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                          : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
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
                            const p = descargarFiniquitoPDF(f.id, t?.rut ?? f.trabajadorRut ?? f.trabajadorId);
                            toast.promise(p, {
                              loading: "Generando documento oficial...",
                              success: "PDF descargado y archivado",
                              error: (e: Error) => e.message ?? "Error al generar",
                            });
                            p.catch(() => undefined).finally(() => setDescargando(null));
                          }}
                          title="Descargar PDF oficial (generado en el servidor)"
                          className="p-1.5 rounded-md hover:bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] transition-colors disabled:opacity-50 disabled:cursor-wait"
                        >
                          {descargando === f.id
                            ? <Loader2 size={16} className="animate-spin" />
                            : <Download size={16} />}
                        </button>

                        {!(f.firmado || f.firmadaEn) && (
                          <button
                            disabled={notificando === f.id}
                            onClick={() => {
                              setNotificando(f.id);
                              const p = notificarFiniquitoAlTrabajador(f.id);
                              toast.promise(p, {
                                loading: "Enviando aviso al trabajador...",
                                success: (m: string) => m,
                                error: (e: Error) => e.message ?? "No se pudo enviar el aviso",
                              });
                              p.catch(() => undefined).finally(() => setNotificando(null));
                            }}
                            title="Avisar al trabajador por correo que su finiquito está listo para revisión y firma"
                            className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors disabled:opacity-50 disabled:cursor-wait"
                          >
                            {notificando === f.id ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                          </button>
                        )}

                        {(f.firmado || f.firmadaEn) && (
                          <span title={`Firmado el ${formatFechaCL(f.firmadaEn, "—")}`} className="p-1.5 text-[var(--status-success)]">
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
        </B2BPanel>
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
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <FiniquitosModule />
      </div>
    </LocalErrorBoundary>
  );
}
