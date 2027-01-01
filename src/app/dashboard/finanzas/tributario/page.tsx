"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { esProyectoEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { F29Calculator } from "@/lib/domain/economia/f29Calculator";
import { impuestoUnicoRetenido } from "@/lib/domain/finanzas/impuestoUnicoRetenido";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import type { Gasto, EstadoDePago, F29Resumen } from "@/types/finanzas";
import {
  Receipt,
  Loader2,
  Calculator,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";

const fmt = (n: number) => formatCLPCanonical(n);
const mesActual = () => fechaISOLocal().slice(0, 7);

function TributarioModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [loading, setLoading] = useState(true);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [edps, setEdps] = useState<EstadoDePago[]>([]);
  const [proyectosCount, setProyectosCount] = useState(0);

  const [mesCorte, setMesCorte] = useState(mesActual());
  const [tasaPPM, setTasaPPM] = useState("");
  const [remanente, setRemanente] = useState("0");
  const [resumen, setResumen] = useState<F29Resumen | null>(null);
  /** Retenido en las liquidaciones del mes; null = el rol no puede leerlas o falló la carga. */
  const [impuestoUnico, setImpuestoUnico] = useState<number | null>(null);
  const [calculando, setCalculando] = useState(false);

  // Agrega Gastos y EDPs de TODOS los proyectos de la organización — ambos
  // viven a nivel de proyecto (proyectos/{id}/gastos, .../estados_de_pago),
  // pero el F29 es un consolidado tributario a nivel de organización.
  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const finRepo = finanzasApplicationService;
      // La obra de ejemplo no tiene documentos tributarios: no entra al consolidado.
      const proyectos = (
        await projectApplicationService.listByOrganization(organizationId)
      ).filter((p) => !esProyectoEjemplo(p));
      setProyectosCount(proyectos.length);

      const [gastosPorProyecto, edpsPorProyecto] = await Promise.all([
        Promise.all(proyectos.map((p) => finRepo.listGastos(p.id))),
        Promise.all(proyectos.map((p) => finRepo.listEstadosDePago(p.id))),
      ]);

      setGastos(gastosPorProyecto.flat());
      setEdps(edpsPorProyecto.flat());
    } catch (error) {
      console.error("Error cargando datos tributarios:", error);
      toast.error(
        "No se pudieron cargar los gastos y estados de pago de los proyectos.",
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleCalcular = async (e: React.FormEvent) => {
    e.preventDefault();
    const tasa = Number(tasaPPM);
    if (!tasa || tasa <= 0) {
      toast.error(
        "Ingresa la tasa PPM vigente de tu empresa (varía según ventas de los últimos 12 meses).",
      );
      return;
    }
    if (!organizationId) return;
    setCalculando(true);
    try {
      const params = {
        tasaPPM: tasa,
        remanenteMesAnterior: Number(remanente) || 0,
      };
      // Base: retenciones de honorarios (solo existen en los gastos de proyecto).
      const base = F29Calculator.calcular(mesCorte, gastos, edps, params);
      // IVA y ventas netas salen de los MISMOS libros que muestra "Libros de
      // Compras y Ventas": incluyen además las facturas emitidas/recibidas a
      // nivel de organización y las notas de crédito/débito. Antes el F29 solo
      // miraba gastos y EDPs de proyecto, así que IVA y PPM no coincidían con
      // los libros y omitían toda factura registrada en Facturación.
      const [libroCompras, libroVentas] = await Promise.all([
        finanzasApplicationService.generarLibroCompras(
          organizationId,
          mesCorte,
          gastos,
        ),
        finanzasApplicationService.generarLibroVentas(
          organizationId,
          mesCorte,
          edps,
        ),
      ]);
      setImpuestoUnico(
        await new HRRepository()
          .listLiquidacionesPorPeriodo(organizationId, mesCorte)
          .then(impuestoUnicoRetenido)
          .catch(() => null),
      );
      const totalIvaDebito = libroVentas.totalIva;
      const totalIvaCredito = libroCompras.totalIva;
      const totalPPM = libroVentas.totalNeto * (tasa / 100);
      const ivaAPagar =
        totalIvaDebito - totalIvaCredito - params.remanenteMesAnterior;
      setResumen({
        ...base,
        totalIvaDebito,
        totalIvaCredito,
        ivaAPagar,
        totalPPM,
        impuestoTotalDeterminado:
          Math.max(0, ivaAPagar) + totalPPM + base.totalRetencionesHonorarios,
      });
    } catch (error) {
      console.error("Error calculando F29:", error);
      toast.error(
        "No se pudo calcular el F29. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setCalculando(false);
    }
  };

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <B2BPanel relleno="normal">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
            <Calculator size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-cuerpo font-bold text-[var(--text-primary)]">
              Calcular F29
            </h2>
            <p className="text-caption text-[var(--text-secondary)]">
              {loading
                ? "Cargando datos de proyectos…"
                : `Consolidado de ${proyectosCount} proyecto(s) — ${gastos.length} gastos, ${edps.length} estados de pago, más facturas y notas de la organización`}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCalcular}
          className="grid grid-cols-1 @3xl:grid-cols-3 gap-6"
        >
          <div>
            <label htmlFor="tributario-mes-corte" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Mes de Corte
            </label>
            <input
              id="tributario-mes-corte"
              type="month"
              value={mesCorte}
              onChange={(e) => setMesCorte(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label htmlFor="tributario-tasa-ppm" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Tasa PPM (%)
            </label>
            <input
              id="tributario-tasa-ppm"
              type="number"
              step="0.01"
              placeholder="Ej. 1.00"
              value={tasaPPM}
              onChange={(e) => setTasaPPM(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="tributario-remanente" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Remanente Mes Anterior
            </label>
            <input
              id="tributario-remanente"
              type="number"
              value={remanente}
              onChange={(e) => setRemanente(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@3xl:col-span-3">
            <B2BButton
              type="submit"
              disabled={loading || calculando}
              tamano="lg" className="flex"
            >
              {loading || calculando ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Calculator size={16} />
              )}
              Calcular F29
            </B2BButton>
          </div>
        </form>
      </B2BPanel>

      {resumen && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
        >
          <div className="px-6 py-4 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex items-center gap-2">
            <Receipt size={16} className="text-[var(--primary)]" />
            <h3 className="text-caption font-bold text-[var(--text-primary)] min-w-0 break-words">
              F29 — Período {resumen.mesCorte}
            </h3>
          </div>
          <div className="p-4 @md:p-6 grid grid-cols-1 @4xl:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-caption font-bold text-[var(--text-secondary)] flex items-center gap-2">
                  <TrendingUp
                    size={14}
                    className="text-[var(--status-success)]"
                  />{" "}
                  IVA Débito (Ventas)
                </span>
                <span className="text-cuerpo font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                  {fmt(resumen.totalIvaDebito)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-caption font-bold text-[var(--text-secondary)] flex items-center gap-2">
                  <TrendingDown
                    size={14}
                    className="text-[var(--status-error)]"
                  />{" "}
                  IVA Crédito (Compras)
                </span>
                <span className="text-cuerpo font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                  {fmt(resumen.totalIvaCredito)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-caption font-bold text-[var(--text-secondary)]">
                  PPM ({resumen.tasaPPM}%)
                </span>
                <span className="text-cuerpo font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                  {fmt(resumen.totalPPM)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]">
                <span className="text-caption font-bold text-[var(--text-secondary)]">
                  Retención Boletas Honorarios
                </span>
                <span className="text-cuerpo font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                  {fmt(resumen.totalRetencionesHonorarios)}
                </span>
              </div>
            </div>
            <div className="flex flex-col justify-center items-center min-w-0 bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 @md:p-6">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] mb-2 text-center">
                Impuesto a pagar
              </p>
              <p
                className="text-titulo @md:text-titulo font-black font-sora tracking-tight whitespace-nowrap tabular-nums max-w-full truncate text-[var(--text-primary)]"
              >
                {fmt(resumen.impuestoTotalDeterminado)}
              </p>
              <p className="text-caption text-[var(--text-muted)] mt-2 text-center">
                {resumen.ivaAPagar < 0
                  ? `IVA a favor (remanente para el próximo mes): ${fmt(Math.abs(resumen.ivaAPagar))}. El PPM y las retenciones se pagan igual.`
                  : `De eso, IVA: ${fmt(resumen.ivaAPagar)}`}
              </p>
              <p className="text-caption text-[var(--text-secondary)] mt-4 text-center">
                {impuestoUnico === null
                  ? "Falta sumar el impuesto único retenido a los trabajadores: tu rol no ve las liquidaciones o no se pudieron leer."
                  : impuestoUnico > 0
                    ? `Falta sumar el impuesto único retenido a los trabajadores: ${fmt(impuestoUnico)} en las liquidaciones emitidas de este período. Se declara en el F29 del mes en que pagaste esos sueldos.`
                    : "Sin impuesto único retenido en las liquidaciones emitidas de este período."}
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
    <ModuleErrorBoundary>
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <EncabezadoPagina
          seccion="Finanzas"
          titulo="Tributario / F29"
          descripcion="Consolidación de IVA, PPM y retenciones para el pago mensual de impuestos."
        />
        <TributarioModule />
      </div>
    </ModuleErrorBoundary>
  );
}
