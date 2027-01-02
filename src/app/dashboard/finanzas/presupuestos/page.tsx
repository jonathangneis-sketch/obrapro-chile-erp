"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { esProyectoEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { calcularResumenCostos, esObraSobrepasada } from "@/components/finanzas/ResumenDisponibleObra";
import {
  PieChart,
  AlertTriangle,
  Loader2,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";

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
  ocsEnOtraMoneda: number;
}

const fmt = (n: number) => formatCLPCanonical(n);

function PresupuestosModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const { puedeIrA } = usePermissions();
  const organizationId = sesion?.organizationId;

  const [filas, setFilas] = useState<FilaPresupuesto[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);

  const claveCarga = !authLoading && !isAnonymous && organizationId ? organizationId : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;
    const cargar = async () => {
      try {
        // La obra de ejemplo no es parte del control presupuestario de la empresa.
        const proyectos = (
          await projectApplicationService.listByOrganization(claveCarga)
        ).filter((p) => !esProyectoEjemplo(p));
        const finRepo = finanzasApplicationService;

        const rollups = await Promise.all(
          proyectos.map(async (p): Promise<FilaPresupuesto> => {
            const [partidas, gastos, ocs] = await Promise.all([
              presupuestoMaestroService.listPartidas(p.id),
              finRepo.listGastos(p.id),
              getOrdenesCompra(claveCarga, { proyectoId: p.id }),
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
              ocsEnOtraMoneda: resumen.ocsEnOtraMoneda,
            };
          }),
        );

        if (!cancelado) {
          setFilas(
            rollups.filter(
              (f) =>
                f.presupuestado > 0 || f.incurrido > 0 || f.comprometido > 0 || f.ocsEnOtraMoneda > 0,
            ),
          );
        }
      } catch (error) {
        console.error("Error consolidando presupuestos:", error);
        if (!cancelado)
          toast.error(
            "No se pudo consolidar el estado presupuestario de los proyectos.",
          );
      } finally {
        if (!cancelado) setCargadoPara(claveCarga);
      }
    };
    void cargar();
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  const kpis = useMemo(() => {
    const totalPresupuestado = filas.reduce((s, f) => s + f.presupuestado, 0);
    const totalIncurrido = filas.reduce((s, f) => s + f.incurrido, 0);
    // Mismo criterio que el «disponible» de `calcularResumenCostos`: incurrido +
    // comprometido sobre lo presupuestado.
    const sobrepasados = filas.filter(esObraSobrepasada).length;
    return { totalPresupuestado, totalIncurrido, sobrepasados };
  }, [filas]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @3xl:grid-cols-2 @6xl:grid-cols-3 gap-6">
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
              <PieChart size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Presupuestado Total
              </p>
              <p
                className="text-titulo font-black tracking-tight mt-2 whitespace-nowrap tabular-nums truncate"
                title={loading ? undefined : fmt(kpis.totalPresupuestado)}
              >
                {loading ? "—" : fmt(kpis.totalPresupuestado)}
              </p>
            </div>
          </div>
        </B2BPanel>
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center shrink-0">
              <TrendingUp size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Incurrido Total
              </p>
              <p
                className="text-titulo font-black tracking-tight mt-2 whitespace-nowrap tabular-nums truncate"
                title={loading ? undefined : fmt(kpis.totalIncurrido)}
              >
                {loading ? "—" : fmt(kpis.totalIncurrido)}
              </p>
            </div>
          </div>
        </B2BPanel>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center shrink-0">
              <AlertTriangle size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">
                Proyectos Sobrepasados
              </p>
              <p className="text-titulo font-black text-[var(--status-warning)] tracking-tight mt-2 tabular-nums">
                {loading ? "—" : kpis.sobrepasados}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-4 text-caption text-[var(--text-secondary)]">
        Consolidado automático desde el Presupuesto Maestro de cada proyecto
        (partidas, costo incurrido de bodega y RRHH) más las facturas
        registradas en Gastos. Las Órdenes de Compra vigentes se muestran como{" "}
        <strong>Comprometido</strong> — no se suman al incurrido para evitar
        contarlas dos veces cuando ya generaron su factura.
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[860px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {[
                  "Proyecto",
                  "Presupuestado",
                  "Incurrido",
                  "Comprometido (OC)",
                  "Desviación",
                  "",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-6 py-4 text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-[var(--text-muted)]"
                  >
                    <Loader2
                      size={18}
                      className="animate-spin inline-block mr-2"
                    />
                    Consolidando presupuestos de todos los proyectos...
                  </td>
                </tr>
              )}
              {!loading &&
                filas.map((f) => {
                  const desviacion = f.presupuestado - f.incurrido;
                  const sobrepasado = desviacion < 0;
                  return (
                    <tr
                      key={f.proyectoId}
                      className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <td className="px-6 py-4 text-caption font-bold text-[var(--text-primary)]">
                        {f.proyecto}
                      </td>
                      <td className="px-6 py-4 text-caption font-mono text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                        {fmt(f.presupuestado)}
                      </td>
                      <td className="px-6 py-4 text-caption font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                        {fmt(f.incurrido)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-caption font-mono text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                          {fmt(f.comprometido)}
                        </div>
                        {f.comprometidoSinImputar > 0 && (
                          <div className="mt-2 inline-flex items-center whitespace-nowrap tabular-nums px-2 py-0.5 rounded text-caption font-bold bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] uppercase tracking-widest">
                            {fmt(f.comprometidoSinImputar)} sin imputar
                          </div>
                        )}
                        {f.ocsEnOtraMoneda > 0 && (
                          <div className="mt-2 text-caption text-[var(--status-warning)]">
                            Sin contar {f.ocsEnOtraMoneda} OC en UF o dólares
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-6 py-4 text-caption font-mono font-bold whitespace-nowrap tabular-nums ${sobrepasado ? "text-[var(--status-error)]" : "text-[var(--status-success)]"}`}
                      >
                        {sobrepasado ? "−" : "+"}
                        {fmt(Math.abs(desviacion))}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {/* El contador no tiene el módulo Proyectos: sin enlace que lo expulse. */}
                        {puedeIrA("/dashboard/proyectos") && (
                          <Link
                            href={`/dashboard/proyectos/${f.proyectoId}/presupuesto/general`}
                            className="inline-flex items-center gap-2 whitespace-nowrap text-caption font-bold text-[var(--primary)] hover:underline"
                          >
                            Ver detalle <ArrowRight size={12} />
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          {!loading && filas.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-caption">
              Todavía no hay proyectos con presupuesto, gastos u órdenes de
              compra registrados.
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function Page() {
  return (
    <ModuleErrorBoundary>
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <EncabezadoPagina
          seccion="Finanzas"
          titulo="Control presupuestario"
          descripcion="Presupuestado vs. incurrido real por proyecto, consolidado automáticamente — sin datos manuales."
        />
        <PresupuestosModule />
      </div>
    </ModuleErrorBoundary>
  );
}
