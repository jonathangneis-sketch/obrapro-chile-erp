"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useEmpresaDocumento } from "@/hooks/useEmpresaDocumento";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { projectService } from "@/lib/services/projectService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import {
  resumenPrevisionalPorObra,
  type ResumenPrevisionalObra,
} from "@/lib/domain/hr/resumenPrevisional";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import { Building2, Search, Filter, Loader2, Info, Download, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

const hrRepo = new HRRepository();

const fmt = (n: number) => formatCLP(n);

interface CostoObra {
  proyectoId: string;
  proyectoNombre: string;
  totalTrabajadores: number;
  totalAFP: number;
  totalSalud: number;
  /** AFC trabajador + empleador. */
  totalCesantia: number;
  totalMutualSIS: number;
  totalGeneral: number;
}

export default function CostosPorObraPage() {
  const { user, sesion } = useAuth();
  /** Membrete con el logo de la empresa para el PDF exportado. */
  const empresaDoc = useEmpresaDocumento();
  const organizationId = sesion?.organizationId;

  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  /** true si la UF del período vino del respaldo local y no del cron. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [filtroPeriodo, setFiltroPeriodo] = useState(() => fechaISOLocal().slice(0, 7));
  const [search, setSearch] = useState("");

  const [liquidaciones, setLiquidaciones] = useState<LiquidacionSueldo[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [valorUF, setValorUF] = useState<number | null>(null);

  // UF del período que se está costeando (`filtroPeriodo`), no la de "hoy"
  // — mismo criterio que liquidaciones, finiquitos y Previred.
  useEffect(() => {
    let cancelado = false;
    setValorUF(null);
    indicadoresEconomicosService
      .getDelPeriodoOFallback(filtroPeriodo)
      .then((ind) => {
        if (cancelado) return;
        setValorUF(ind.uf || null);
        setIndicadoresEnRespaldo(esIndicadorDeRespaldo(ind.fuente));
      })
      .catch(() => {
        if (!cancelado) setValorUF(null);
      });
    return () => {
      cancelado = true;
    };
  }, [filtroPeriodo]);

  const cargar = useCallback(async () => {
    if (!user || user.isAnonymous || !organizationId) {
      setLoading(false);
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(filtroPeriodo)) {
      setLiquidaciones([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorCarga(null);
    try {
      // Solo el período elegido: `listLiquidaciones` trae un máximo de 500
      // docs de TODA la organización y dejaba fuera períodos recientes.
      const [liq, trab, projs] = await Promise.all([
        hrRepo.listLiquidacionesPorPeriodo(organizationId, filtroPeriodo),
        rrhhDocumentosApplicationService.listTrabajadores(organizationId),
        projectService.listByOrganization(organizationId),
      ]);
      setLiquidaciones(liq);
      setTrabajadores(trab);
      setProyectos(projs);
    } catch (err) {
      console.error(err);
      setErrorCarga("No se pudieron cargar los datos de costos por obra.");
      toast.error("Error al cargar los datos de costos por obra.");
    } finally {
      setLoading(false);
    }
  }, [user, organizationId, filtroPeriodo]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const costos: CostoObra[] = useMemo(() => {
    if (!liquidaciones.length) return [];

    const obraActual = new Map<string, string | undefined>();
    trabajadores.forEach((t) => obraActual.set(t.id, t.proyectoId));
    const nombreProyecto = new Map(proyectos.map((p) => [p.id, p.nombre]));

    const grupos: ResumenPrevisionalObra[] = resumenPrevisionalPorObra(
      liquidaciones,
      valorUF,
      (trabajadorId) => obraActual.get(trabajadorId),
    );

    return grupos.map((g) => {
      const pid = g.proyectoId ?? "sin-proyecto";
      return {
        proyectoId: pid,
        proyectoNombre: g.proyectoId
          ? nombreProyecto.get(g.proyectoId) ?? "Obra no encontrada"
          : "Trabajadores Central / Sin Proyecto",
        totalTrabajadores: g.totalTrabajadores,
        totalAFP: g.totalAFP,
        totalSalud: g.totalSalud,
        totalCesantia: g.totalCesantia,
        totalMutualSIS: g.totalMutual + g.totalSIS,
        totalGeneral: g.totalAPagar,
      };
    });
  }, [liquidaciones, trabajadores, proyectos, valorUF]);

  const filtered = costos.filter(c => c.proyectoNombre.toLowerCase().includes(search.toLowerCase()));

  const handleExportarPDF = async () => {
    try {
      const [{ ReporteTablaPdf }, { descargarPdf, numeroDocumentoSimple }, { periodoEnPalabras }, { empresaDocumentoDesdeOrganizacion }] =
        await Promise.all([
          import("@/lib/pdf/documentos/ReporteTablaPdf"),
          import("@/lib/pdf/descargarPdf"),
          import("@/lib/pdf/marca/tokens"),
          import("@/lib/pdf/marca/empresaDocumento"),
        ]);
      const total = (k: "totalAFP" | "totalSalud" | "totalCesantia" | "totalMutualSIS" | "totalGeneral") =>
        filtered.reduce((acc, c) => acc + (c[k] || 0), 0);
      await descargarPdf(
        React.createElement(ReporteTablaPdf, {
          empresa: empresaDoc ?? empresaDocumentoDesdeOrganizacion(null),
          tipo: "Remuneraciones · leyes sociales",
          titulo: "Cotizaciones por obra",
          subtitulo: periodoEnPalabras(filtroPeriodo),
          numero: numeroDocumentoSimple("REP"),
          indicadores: [
            { etiqueta: "Obras", valor: String(filtered.length) },
            { etiqueta: "Trabajadores", valor: String(filtered.reduce((a, c) => a + c.totalTrabajadores, 0)) },
            { etiqueta: "Total cotizaciones", valor: fmt(total("totalGeneral")) },
          ],
          columnas: [
            { titulo: "Obra", ancho: 2.6 },
            { titulo: "Trab.", ancho: 0.6, alinear: "right", mono: true },
            { titulo: "AFP", alinear: "right", mono: true },
            { titulo: "Salud", alinear: "right", mono: true },
            { titulo: "AFC trab. + emp.", alinear: "right", mono: true },
            { titulo: "Mutual + SIS", alinear: "right", mono: true },
            { titulo: "Total", alinear: "right", mono: true },
          ],
          filas: filtered.map((c) => [
            c.proyectoNombre,
            String(c.totalTrabajadores),
            fmt(c.totalAFP),
            fmt(c.totalSalud),
            fmt(c.totalCesantia),
            fmt(c.totalMutualSIS),
            fmt(c.totalGeneral),
          ]),
          pie: ["Total", String(filtered.reduce((a, c) => a + c.totalTrabajadores, 0)), fmt(total("totalAFP")), fmt(total("totalSalud")), fmt(total("totalCesantia")), fmt(total("totalMutualSIS")), fmt(total("totalGeneral"))],
        }),
        `costos_cotizaciones_${filtroPeriodo}.pdf`,
      );
    } catch (e) {
      console.error(e);
      toast.error("Error al exportar a PDF.");
    }
  };

  return (
    <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto space-y-8 font-sans pb-24">
      {indicadoresEnRespaldo && <AvisoIndicadoresRespaldo periodo={filtroPeriodo} />}
      {/* HEADER */}
      <div className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-6 mb-2">
        <div className="min-w-0">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight break-words">
            Costos de Cotizaciones por Obra
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">
            Desglose de aportes patronales y retenciones a trabajadores por centro de costo
            <span className="ml-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] text-xs font-semibold border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
              UF del período: {valorUF ? fmt(valorUF) : "No disponible"}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={handleExportarPDF}
            className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[13px] font-bold shadow-sm transition-all"
          >
            <Download size={16} /> Exportar Reporte
          </button>
        </div>
      </div>

      {/* FILTROS */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-2.5 flex flex-col md:flex-row gap-4 justify-between items-center shadow-sm">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 py-2 rounded-xl">
            <Filter size={14} className="text-[var(--text-muted)]"/>
            <input 
              type="month" 
              value={filtroPeriodo} 
              onChange={e => setFiltroPeriodo(e.target.value)} 
              className="bg-transparent text-sm font-bold text-[var(--text-primary)] outline-none" 
            />
          </div>
        </div>
        <div className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input 
            type="text" 
            placeholder="Buscar obra..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2 text-sm font-medium focus:outline-none focus:border-[var(--primary)]" 
          />
        </div>
      </div>

      {/* INFO CARD */}
      <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-2xl p-4 flex gap-4">
        <Info className="text-[var(--status-info)] shrink-0" size={24} />
        <div className="text-sm text-[var(--status-info)]">
          <p className="font-bold mb-1">Sobre el cálculo de costos</p>
          <p>
            Este reporte consolida las liquidaciones emitidas o pagadas del período, agrupadas por la obra registrada en cada
            liquidación. Incluye los descuentos al trabajador (AFP, Salud, AFC) y los aportes de cargo del empleador (Mutual,
            SIS y AFC empleador), con el mismo criterio que el archivo Previred. Se usa el costo empleador guardado al emitir;
            si una liquidación antigua no lo trae, se recalcula con las tasas vigentes y los topes imponibles según la UF
            del período ({valorUF ? fmt(valorUF) : "no disponible"}).
          </p>
        </div>
      </div>

      {/* TABLE */}
      {loading ? (
        <div className="min-h-[30vh] flex flex-col items-center justify-center text-[var(--text-secondary)]">
          <Loader2 className="animate-spin mb-4" size={32} />
          <p>Calculando costos por obra...</p>
        </div>
      ) : errorCarga ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-sm">
          <AlertTriangle size={18} /> {errorCarga}
          <button onClick={() => void cargar()} className="ml-auto px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-bold">
            Reintentar
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-[var(--bg-surface)] px-4 @md:px-10 py-20 text-center border border-dashed border-[var(--border-default)] rounded-none">
          <Building2 size={48} className="text-[var(--text-muted)] opacity-50 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">No hay datos para {filtroPeriodo}</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            Asegúrate de que haya liquidaciones en estado &quot;Emitida&quot; o &quot;Pagada&quot; para este período.
            Las liquidaciones en estado &quot;Borrador&quot; no se contabilizan en este reporte.
          </p>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse tabular-nums [&_.font-mono]:whitespace-nowrap">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)]">Proyecto / Obra</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-center">Nº Trabs.</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total AFP</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total Salud</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total AFC<br/><span className="text-[9.5px] font-normal lowercase tracking-normal">(Trab + Emp)</span></th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Mutual + SIS<br/><span className="text-[9.5px] font-normal lowercase tracking-normal">(Cargo Empleador)</span></th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-primary)] text-right bg-[color-mix(in_srgb,var(--primary)_6%,transparent)]">Total Cotizaciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.proyectoId} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 shrink-0 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner">
                          <Building2 size={16} className="text-[var(--text-secondary)]" />
                        </div>
                        <p className="text-[13px] font-bold text-[var(--text-primary)]">{item.proyectoNombre}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] font-medium text-center">{item.totalTrabajadores}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(item.totalAFP)}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(item.totalSalud)}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(item.totalCesantia)}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right text-[var(--text-secondary)]">{fmt(item.totalMutualSIS)}</td>
                    <td className="px-6 py-4 text-[14px] font-bold font-mono text-right text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
                      {fmt(item.totalGeneral)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] font-bold">
                <tr>
                  <td className="px-6 py-4 text-[12px] uppercase">TOTALES</td>
                  <td className="px-6 py-4 text-[13px] text-center">{filtered.reduce((s, c) => s + c.totalTrabajadores, 0)}</td>
                  <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalAFP, 0))}</td>
                  <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalSalud, 0))}</td>
                  <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalCesantia, 0))}</td>
                  <td className="px-6 py-4 text-[13px] font-mono text-right text-[var(--text-secondary)]">{fmt(filtered.reduce((s, c) => s + c.totalMutualSIS, 0))}</td>
                  <td className="px-6 py-4 text-[15px] font-black font-mono text-right text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_50%,transparent)]">
                    {fmt(filtered.reduce((s, c) => s + c.totalGeneral, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}
