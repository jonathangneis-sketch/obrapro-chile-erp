"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { calcularResumenCostos } from "@/components/finanzas/ResumenDisponibleObra";
import { PieChart, AlertTriangle, Loader2, ArrowRight, TrendingUp } from "lucide-react";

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

interface FilaPresupuesto {
  proyectoId: string;
  proyecto: string;
  presupuestado: number;
  incurrido: number;
  comprometido: number;
  /**
   * Parte del comprometido que NO está imputada a ninguna partida.
   * Se muestra aparte: si se mezclara con el resto, nadie corregiría la
   * imputación y el control por partida se degradaría en silencio.
   */
  comprometidoSinImputar: number;
}

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

function PresupuestosModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [filas, setFilas] = useState<FilaPresupuesto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    let cancelado = false;
    const cargar = async () => {
      setLoading(true);
      try {
        const proyectos = await new ProjectRepository().listByOrganization(organizationId);
        const finRepo = new FinanzasRepository();

        const rollups = await Promise.all(
          proyectos.map(async (p): Promise<FilaPresupuesto> => {
            const [partidas, gastos, ocs] = await Promise.all([
              presupuestoMaestroService.listPartidas(p.id),
              finRepo.listGastos(p.id),
              getOrdenesCompra(organizationId, { proyectoId: p.id }),
            ]);
            // Fuente ÚNICA (2026-08-13): antes esta vista recalculaba a mano con
            // criterios propios — `oc.total` (CON IVA) como comprometido, sin
            // liberar lo ya recibido, y sumando `costoIncurridoTotal + gastos`,
            // que contaba dos veces el mismo material (consumo de bodega + su
            // factura). Daba 19% de diferencia contra `ResumenDisponibleObra`
            // para la misma obra. Ver `calcularResumenCostos`.
            const resumen = calcularResumenCostos(partidas, ocs, gastos);
            return {
              proyectoId: p.id,
              proyecto: p.nombre,
              presupuestado: resumen.presupuestado,
              incurrido: resumen.gastado,
              comprometido: resumen.comprometidoTotal,
              comprometidoSinImputar: resumen.comprometidoSinImputar,
            };
          }),
        );

        if (!cancelado) {
          setFilas(rollups.filter((f) => f.presupuestado > 0 || f.incurrido > 0 || f.comprometido > 0));
        }
      } catch (error) {
        console.error("Error consolidando presupuestos:", error);
        if (!cancelado) toast.error("No se pudo consolidar el estado presupuestario de los proyectos.");
      } finally {
        if (!cancelado) setLoading(false);
      }
    };
    cargar();
    return () => {
      cancelado = true;
    };
  }, [organizationId, authLoading, isAnonymous]);

  const kpis = useMemo(() => {
    const totalPresupuestado = filas.reduce((s, f) => s + f.presupuestado, 0);
    const totalIncurrido = filas.reduce((s, f) => s + f.incurrido, 0);
    const sobrepasados = filas.filter((f) => f.incurrido > f.presupuestado).length;
    return { totalPresupuestado, totalIncurrido, sobrepasados };
  }, [filas]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <PieChart size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Presupuestado Total</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : fmt(kpis.totalPresupuestado)}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <TrendingUp size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Incurrido Total</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : fmt(kpis.totalIncurrido)}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Proyectos Sobrepasados</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.sobrepasados}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[12px] text-[var(--text-secondary)]">
        Consolidado automático desde el Presupuesto Maestro de cada proyecto (partidas, costo incurrido de bodega y RRHH) más las
        facturas registradas en Gastos. Las Órdenes de Compra vigentes se muestran como <strong>Comprometido</strong> — no se
        suman al incurrido para evitar contarlas dos veces cuando ya generaron su factura.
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
                {["Proyecto", "Presupuestado", "Incurrido", "Comprometido (OC)", "Desviación", ""].map((h) => (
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
                    Consolidando presupuestos de todos los proyectos...
                  </td>
                </tr>
              )}
              {!loading && filas.map((f) => {
                const desviacion = f.presupuestado - f.incurrido;
                const sobrepasado = desviacion < 0;
                return (
                  <tr key={f.proyectoId} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{f.proyecto}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-[var(--text-secondary)]">{fmt(f.presupuestado)}</td>
                    <td className="px-6 py-4 text-[13px] font-mono font-bold text-[var(--text-primary)]">{fmt(f.incurrido)}</td>
                    <td className="px-6 py-4">
                      <div className="text-[13px] font-mono text-[var(--text-secondary)]">
                        {fmt(f.comprometido)}
                      </div>
                      {f.comprometidoSinImputar > 0 && (
                        <div className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20 uppercase tracking-widest">
                          {fmt(f.comprometidoSinImputar)} sin imputar
                        </div>
                      )}
                    </td>
                    <td className={`px-6 py-4 text-[13px] font-mono font-bold ${sobrepasado ? "text-red-500" : "text-emerald-500"}`}>
                      {sobrepasado ? "−" : "+"}{fmt(Math.abs(desviacion))}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/dashboard/proyectos/${f.proyectoId}/presupuesto/general`}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline"
                      >
                        Ver detalle <ArrowRight size={12} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && filas.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              Todavía no hay proyectos con presupuesto, gastos u órdenes de compra registrados.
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
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Control Presupuestario</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Presupuestado vs. incurrido real por proyecto, consolidado automáticamente — sin datos manuales.</p>
        </div>
        <PresupuestosModule />
      </div>
    </LocalErrorBoundary>
  );
}
