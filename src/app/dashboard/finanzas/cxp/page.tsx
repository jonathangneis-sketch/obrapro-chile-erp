"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { ArrowDownLeft, Search, Wallet, Clock3, CheckCircle2, Loader2 } from "lucide-react";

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

interface FacturaRecibida {
  id: string;
  numeroFactura: string;
  entidad: string;
  monto: number;
  fechaVencimiento: string;
  estado: "Pendiente" | "Pagada" | "Anulada";
  /** Presente cuando la fila la generó el puente nómina → finanzas (ej. cotizaciones Previred), no un tercero. */
  origen?: string;
  periodo?: string;
}

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

function CxpModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [facturas, setFacturas] = useState<FacturaRecibida[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [pagando, setPagando] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    finanzasApplicationService
      .listarFacturasRecibidas(organizationId)
      .then((docs) => {
        setFacturas(
          docs.map((f) => ({
            id: f.id,
            numeroFactura: f.numeroFactura,
            entidad: f.entidad,
            monto: f.monto,
            fechaVencimiento: f.fechaVencimiento,
            estado: f.estado,
            origen: (f as unknown as { origen?: string }).origen,
            periodo: (f as unknown as { periodo?: string }).periodo,
          })),
        );
      })
      .catch((err) => {
        console.error("Error cargando facturas recibidas:", err);
        toast.error("No se pudieron cargar las cuentas por pagar.");
      })
      .finally(() => setLoading(false));
  }, [organizationId, authLoading, isAnonymous]);

  const marcarPagada = async (f: FacturaRecibida) => {
    setPagando(f.id);
    try {
      await finanzasApplicationService.marcarFacturaPagada(f);
      setFacturas((prev) => prev.map((x) => (x.id === f.id ? { ...x, estado: "Pagada" } : x)));
      toast.success(`Factura ${f.numeroFactura} marcada como pagada.`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar. El estado no cambió.",
      );
    } finally {
      setPagando(null);
    }
  };

  const filtered = facturas.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return f.entidad.toLowerCase().includes(q) || f.numeroFactura.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const pendientes = facturas.filter((f) => f.estado === "Pendiente");
    const totalPorPagar = pendientes.reduce((sum, f) => sum + f.monto, 0);
    const vencidas = pendientes.filter((f) => new Date(f.fechaVencimiento) < new Date()).length;
    return { totalPorPagar, cantidadPendiente: pendientes.length, vencidas };
  }, [facturas]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <Wallet size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total por Pagar</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : fmt(kpis.totalPorPagar)}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <ArrowDownLeft size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Facturas Pendientes</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.cantidadPendiente}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Clock3 size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Vencidas</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.vencidas}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative w-full sm:w-96">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="text"
          placeholder="Buscar por proveedor o folio…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
        />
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
                {["Folio", "Proveedor", "Vencimiento", "Monto", "Estado", ""].map((h) => (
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
                    Cargando cuentas por pagar...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((f) => {
                const vencida = f.estado === "Pendiente" && new Date(f.fechaVencimiento) < new Date();
                return (
                  <tr key={f.id} className={`border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors ${vencida ? "bg-red-500/5" : ""}`}>
                    <td className="px-6 py-4 text-[13px] font-mono font-bold text-[var(--text-primary)]">F-{f.numeroFactura}</td>
                    <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">
                      {f.entidad}
                      {f.origen === "nomina" && (
                        <span
                          title={f.periodo ? `Generada automáticamente al cerrar la nómina de ${f.periodo}` : "Generada automáticamente desde nómina"}
                          className="ml-2 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider rounded-md bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 align-middle"
                        >
                          Nómina
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                      {new Date(f.fechaVencimiento).toLocaleDateString("es-CL")}
                    </td>
                    <td className="px-6 py-4 text-[13px] font-bold text-rose-500 font-mono">{fmt(f.monto)}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                        f.estado === "Pagada"
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : f.estado === "Anulada"
                          ? "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      }`}>
                        {f.estado}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {f.estado === "Pendiente" && (
                        <button
                          onClick={() => marcarPagada(f)}
                          disabled={pagando === f.id}
                          className="flex items-center gap-1.5 ml-auto px-3 py-1.5 border-2 border-emerald-500 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50"
                        >
                          {pagando === f.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                          Marcar Pagada
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {facturas.length === 0
                ? "Todavía no hay facturas recibidas registradas. Se registran desde Facturación."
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
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Cuentas por Pagar</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Facturas recibidas de proveedores y control de deuda.</p>
        </div>
        <CxpModule />
      </div>
    </LocalErrorBoundary>
  );
}
