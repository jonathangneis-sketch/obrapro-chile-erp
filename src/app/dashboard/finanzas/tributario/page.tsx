"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { F29Calculator } from "@/lib/domain/economia/f29Calculator";
import type { Gasto, EstadoDePago, F29Resumen } from "@/types/finanzas";
import { Receipt, Loader2, Calculator, TrendingUp, TrendingDown } from "lucide-react";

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

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
const mesActual = () => new Date().toISOString().slice(0, 7);

function TributarioModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [loading, setLoading] = useState(true);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [edps, setEdps] = useState<EstadoDePago[]>([]);
  const [proyectosCount, setProyectosCount] = useState(0);

  const [mesCorte, setMesCorte] = useState(mesActual());
  const [tasaPPM, setTasaPPM] = useState("");
  const [remanente, setRemanente] = useState("0");
  const [resumen, setResumen] = useState<F29Resumen | null>(null);

  // Agrega Gastos y EDPs de TODOS los proyectos de la organización — ambos
  // viven a nivel de proyecto (proyectos/{id}/gastos, .../estados_de_pago),
  // pero el F29 es un consolidado tributario a nivel de organización.
  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const finRepo = new FinanzasRepository();
      const proyectos = await new ProjectRepository().listByOrganization(organizationId);
      setProyectosCount(proyectos.length);

      const [gastosPorProyecto, edpsPorProyecto] = await Promise.all([
        Promise.all(proyectos.map((p) => finRepo.listGastos(p.id))),
        Promise.all(proyectos.map((p) => finRepo.listEstadosDePago(p.id))),
      ]);

      setGastos(gastosPorProyecto.flat());
      setEdps(edpsPorProyecto.flat());
    } catch (error) {
      console.error("Error cargando datos tributarios:", error);
      toast.error("No se pudieron cargar los gastos y estados de pago de los proyectos.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleCalcular = (e: React.FormEvent) => {
    e.preventDefault();
    const tasa = Number(tasaPPM);
    if (!tasa || tasa <= 0) {
      toast.error("Ingresa la tasa PPM vigente de tu empresa (varía según ventas de los últimos 12 meses).");
      return;
    }
    const resultado = F29Calculator.calcular(mesCorte, gastos, edps, {
      tasaPPM: tasa,
      remanenteMesAnterior: Number(remanente) || 0,
    });
    setResumen(resultado);
  };

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
            <Calculator size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-[var(--text-primary)]">Calcular F29</h2>
            <p className="text-[12px] text-[var(--text-secondary)]">
              {loading ? "Cargando datos de proyectos…" : `Consolidado de ${proyectosCount} proyecto(s) — ${gastos.length} gastos, ${edps.length} estados de pago`}
            </p>
          </div>
        </div>

        <form onSubmit={handleCalcular} className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Mes de Corte</label>
            <input
              type="month"
              value={mesCorte}
              onChange={(e) => setMesCorte(e.target.value)}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tasa PPM (%)</label>
            <input
              type="number"
              step="0.01"
              placeholder="Ej. 1.00"
              value={tasaPPM}
              onChange={(e) => setTasaPPM(e.target.value)}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Remanente Mes Anterior</label>
            <input
              type="number"
              value={remanente}
              onChange={(e) => setRemanente(e.target.value)}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-white rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Calculator size={16} />}
              Calcular F29
            </button>
          </div>
        </form>
      </div>

      {resumen && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
        >
          <div className="px-6 py-4 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex items-center gap-2">
            <Receipt size={16} className="text-[var(--primary)]" />
            <h3 className="text-[13px] font-bold text-[var(--text-primary)]">F29 — Período {resumen.mesCorte}</h3>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[12px] font-bold text-[var(--text-secondary)] flex items-center gap-2">
                  <TrendingUp size={14} className="text-emerald-500" /> IVA Débito (Ventas)
                </span>
                <span className="text-[14px] font-mono font-bold text-[var(--text-primary)]">{fmt(resumen.totalIvaDebito)}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[12px] font-bold text-[var(--text-secondary)] flex items-center gap-2">
                  <TrendingDown size={14} className="text-rose-500" /> IVA Crédito (Compras)
                </span>
                <span className="text-[14px] font-mono font-bold text-[var(--text-primary)]">{fmt(resumen.totalIvaCredito)}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[12px] font-bold text-[var(--text-secondary)]">PPM ({resumen.tasaPPM}%)</span>
                <span className="text-[14px] font-mono font-bold text-[var(--text-primary)]">{fmt(resumen.totalPPM)}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[12px] font-bold text-[var(--text-secondary)]">Retención Boletas Honorarios</span>
                <span className="text-[14px] font-mono font-bold text-[var(--text-primary)]">{fmt(resumen.totalRetencionesHonorarios)}</span>
              </div>
            </div>
            <div className="flex flex-col justify-center items-center bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-6">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] mb-2">
                {resumen.ivaAPagar < 0 ? "Remanente Próximo Mes" : "Impuesto Total a Pagar"}
              </p>
              <p className={`text-4xl font-black font-sora tracking-tight ${resumen.ivaAPagar < 0 ? "text-emerald-500" : "text-[var(--primary)]"}`}>
                {fmt(resumen.ivaAPagar < 0 ? Math.abs(resumen.ivaAPagar) : resumen.impuestoTotalDeterminado)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-2 text-center">
                Posición IVA: {fmt(resumen.ivaAPagar)} {resumen.ivaAPagar < 0 ? "(a favor)" : "(a pagar)"}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Tributario / F29</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Consolidación de IVA, PPM y retenciones para el pago mensual de impuestos.</p>
        </div>
        <TributarioModule />
      </div>
    </LocalErrorBoundary>
  );
}
