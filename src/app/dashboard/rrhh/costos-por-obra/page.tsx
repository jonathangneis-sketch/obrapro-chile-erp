"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { contieneTexto } from "@/lib/utils/contieneTexto";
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
import { B2BPanel, B2BButton } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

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
  const [indicadorDesactualizadoDesde, setIndicadorDesactualizadoDesde] = useState<string | null>(null);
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
        setIndicadorDesactualizadoDesde(ind.desactualizado ? ind.fechaDato : null);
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
        // Cargo del empleador: mutual, SIS y cotización Ley 21.735. Así las
        // columnas suman el total, que ya incluye la reforma previsional.
        totalMutualSIS: g.totalMutual + g.totalSIS + g.totalReforma,
        totalGeneral: g.totalAPagar,
      };
    });
  }, [liquidaciones, trabajadores, proyectos, valorUF]);

  const filtered = costos.filter(c => contieneTexto(c.proyectoNombre, search.toLowerCase()));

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
            { titulo: "Mutual, SIS y Ley 21.735", alinear: "right", mono: true },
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
      {(indicadoresEnRespaldo || indicadorDesactualizadoDesde) && (
        <AvisoIndicadoresRespaldo
          periodo={filtroPeriodo}
          desactualizadoDesde={indicadoresEnRespaldo ? null : indicadorDesactualizadoDesde}
        />
      )}
      <EncabezadoPagina
        seccion="Recursos humanos"
        icono={Building2}
        titulo="Costos de cotizaciones por obra"
        descripcion="Desglose de aportes patronales y retenciones a trabajadores por centro de costo."
        acciones={
          <B2BButton variant="outline" onClick={handleExportarPDF}>
            <Download size={16} aria-hidden /> Exportar Reporte
          </B2BButton>
        }
      >
        <p className="mt-4 inline-flex items-center gap-2 px-2 py-0.5 bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] font-mono text-caption font-semibold border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
          UF del período: {valorUF ? fmt(valorUF) : "Sin registro"}
        </p>
      </EncabezadoPagina>

      {/* FILTROS */}
      <B2BPanel relleno="compacto" className="rounded-2xl flex flex-wrap gap-2 justify-between items-center shadow-sm">
        <div className="flex items-center gap-4 w-full @md:w-auto">
          <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-2 rounded-xl">
            <Filter size={14} aria-hidden className="text-[var(--text-muted)]"/>
            <input 
              type="month" 
              aria-label="Período"
              value={filtroPeriodo} 
              onChange={e => setFiltroPeriodo(e.target.value)} 
              className="min-h-8 bg-transparent text-cuerpo font-bold text-[var(--text-primary)] outline-none foco-visible" 
            />
          </div>
        </div>
        <div className="relative w-full @md:w-80">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input aria-label="Buscar obra..." 
            type="text" 
            placeholder="Buscar obra..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2 text-cuerpo font-medium focus:outline-none focus:border-[var(--primary)]" 
          />
        </div>
      </B2BPanel>

      {/* INFO CARD */}
      <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-2xl p-4 flex gap-4">
        <Info aria-hidden className="text-[var(--status-info)] shrink-0" size={24} />
        <div className="text-cuerpo text-[var(--status-info)]">
          <p className="font-bold mb-2">Sobre el cálculo de costos</p>
          <p>
            Este reporte consolida las liquidaciones emitidas o pagadas del período, agrupadas por la obra registrada en cada
            liquidación. Incluye los descuentos al trabajador (AFP, Salud, AFC) y los aportes de cargo del empleador (Mutual,
            SIS y AFC empleador), con el mismo criterio que el archivo Previred. Se usa el costo empleador guardado al emitir;
            si una liquidación antigua no lo trae, se recalcula con las tasas vigentes y los topes imponibles según la UF
            del período ({valorUF ? fmt(valorUF) : "sin registro"}).
          </p>
        </div>
      </div>

      {/* TABLE */}
      {loading ? (
        <div className="min-h-[30vh] flex flex-col items-center justify-center text-[var(--text-secondary)]">
          <Loader2 aria-hidden className="animate-spin mb-4" size={32} />
          <p>Calculando costos por obra...</p>
        </div>
      ) : errorCarga ? (
        <div role="alert" className="flex flex-wrap items-center gap-4 rounded-2xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-cuerpo">
          <AlertTriangle size={18} aria-hidden /> {errorCarga}
          <B2BButton variant="outline" tamano="sm" onClick={() => void cargar()} className="ml-auto">
            Reintentar
          </B2BButton>
        </div>
      ) : filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <B2BPanel vacio>
            <div className="px-4 @md:px-10 py-20 text-center">
          <Building2 size={48} aria-hidden className="text-[var(--text-muted)] opacity-50 mx-auto mb-4" />
          <h3 className="text-titulo font-bold text-[var(--text-primary)] mb-2">No hay datos para {filtroPeriodo}</h3>
          <p className="text-cuerpo text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            Asegúrate de que haya liquidaciones en estado &quot;Emitida&quot; o &quot;Pagada&quot; para este período.
            Las liquidaciones en estado &quot;Borrador&quot; no se contabilizan en este reporte.
          </p>
            </div>
          </B2BPanel>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <B2BPanel relleno="ninguno" className="overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse tabular-nums [&_.font-mono]:whitespace-nowrap">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)]">Proyecto / Obra</th>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-center">Nº Trabs.</th>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total AFP</th>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total Salud</th>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total AFC<br/><span className="text-caption font-normal lowercase tracking-normal">(Trab + Emp)</span></th>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Mutual, SIS y Ley 21.735<br/><span className="text-caption font-normal lowercase tracking-normal">(Cargo Empleador)</span></th>
                  <th className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-primary)] text-right bg-[color-mix(in_srgb,var(--primary)_6%,transparent)]">Total Cotizaciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.proyectoId} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <B2BPanel className="w-9 h-9 shrink-0 flex items-center justify-center">
                          <Building2 size={16} className="text-[var(--text-secondary)]" />
                        </B2BPanel>
                        <p className="text-caption font-bold text-[var(--text-primary)]">{item.proyectoNombre}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-caption font-medium text-center">{item.totalTrabajadores}</td>
                    <td className="px-6 py-4 text-caption font-mono text-right">{fmt(item.totalAFP)}</td>
                    <td className="px-6 py-4 text-caption font-mono text-right">{fmt(item.totalSalud)}</td>
                    <td className="px-6 py-4 text-caption font-mono text-right">{fmt(item.totalCesantia)}</td>
                    <td className="px-6 py-4 text-caption font-mono text-right text-[var(--text-secondary)]">{fmt(item.totalMutualSIS)}</td>
                    <td className="px-6 py-4 text-cuerpo font-bold font-mono text-right text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
                      {fmt(item.totalGeneral)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] font-bold">
                <tr>
                  <td className="px-6 py-4 text-caption uppercase">Totales</td>
                  <td className="px-6 py-4 text-caption text-center">{filtered.reduce((s, c) => s + c.totalTrabajadores, 0)}</td>
                  <td className="px-6 py-4 text-caption font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalAFP, 0))}</td>
                  <td className="px-6 py-4 text-caption font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalSalud, 0))}</td>
                  <td className="px-6 py-4 text-caption font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalCesantia, 0))}</td>
                  <td className="px-6 py-4 text-caption font-mono text-right text-[var(--text-secondary)]">{fmt(filtered.reduce((s, c) => s + c.totalMutualSIS, 0))}</td>
                  <td className="px-6 py-4 text-cuerpo font-black font-mono text-right text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_50%,transparent)]">
                    {fmt(filtered.reduce((s, c) => s + c.totalGeneral, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          </B2BPanel>
        </motion.div>
      )}
    </div>
  );
}
