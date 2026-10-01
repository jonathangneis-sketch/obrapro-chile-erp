"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { projectService } from "@/lib/services/projectService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { getTasaCesantiaEmpleador, TASA_MUTUAL_BASICA, TASA_SIS_EMPLEADOR, aplicarTopeImponible, TOPE_IMPONIBLE_UF, TOPE_IMPONIBLE_CESANTIA_UF } from "@/lib/domain/hr/previredIndicadores";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { Building2, Search, Filter, Loader2, ArrowDownCircle, Info, Download } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

const hrRepo = new HRRepository();

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

interface CostoObra {
  proyectoId: string;
  proyectoNombre: string;
  totalTrabajadores: number;
  totalAFP: number;
  totalSalud: number;
  totalCesantiaTrabajador: number;
  totalCesantiaEmpleador: number;
  totalMutualSIS: number;
  totalGeneral: number;
}

export default function CostosPorObraPage() {
  const { user, sesion } = useAuth();
  
  const [loading, setLoading] = useState(true);
  /** true si la UF del período vino del respaldo local y no del cron. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [filtroPeriodo, setFiltroPeriodo] = useState(() => new Date().toISOString().slice(0, 7));
  const [search, setSearch] = useState("");
  
  const [liquidaciones, setLiquidaciones] = useState<LiquidacionSueldo[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [valorUF, setValorUF] = useState<number | null>(null);

  // UF del período que se está costeando (`filtroPeriodo`), no la de "hoy"
  // — auditoría 2026-09-16, mismo criterio que liquidaciones y finiquitos.
  useEffect(() => {
    let cancelado = false;
    indicadoresEconomicosService.getDelPeriodoOFallback(filtroPeriodo).then((ind) => {
      if (cancelado) return;
      setValorUF(ind.uf || null);
      setIndicadoresEnRespaldo(esIndicadorDeRespaldo(ind.fuente));
    });
    return () => {
      cancelado = true;
    };
  }, [filtroPeriodo]);

  useEffect(() => {
    async function loadData() {
      if (!user || user.isAnonymous || !sesion?.organizationId) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const [liq, trab, projs] = await Promise.all([
          hrRepo.listLiquidaciones(sesion.organizationId),
          rrhhDocumentosApplicationService.listTrabajadores(sesion.organizationId),
          projectService.listByOrganization(sesion.organizationId)
        ]);
        setLiquidaciones(liq);
        setTrabajadores(trab);
        setProyectos(projs);
      } catch (err) {
        toast.error("Error al cargar los datos de costos por obra.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user, sesion]);

  const costos: CostoObra[] = useMemo(() => {
    if (!liquidaciones.length || !trabajadores.length) return [];
    
    // Filtrar liquidaciones por el periodo seleccionado
    const liqPeriodo = liquidaciones.filter(l => l.periodo === filtroPeriodo && l.estado !== "borrador");
    
    // Crear mapa de trabajador -> proyecto
    const mapTrab = new Map<string, Trabajador>();
    trabajadores.forEach(t => mapTrab.set(t.id, t));
    
    const projMap = new Map<string, ProjectRecord>();
    proyectos.forEach(p => projMap.set(p.id, p));

    const agrupados = new Map<string, CostoObra>();

    liqPeriodo.forEach(liq => {
      const trab = mapTrab.get(liq.trabajadorId);
      // Si el trabajador no tiene proyecto o ya fue borrado, lo agrupamos en "Sin Proyecto"
      const pid = trab?.proyectoId || "sin-proyecto";
      const pName = projMap.get(pid)?.nombre || (pid === "sin-proyecto" ? "Trabajadores Central / Sin Proyecto" : "Proyecto Desconocido");

      if (!agrupados.has(pid)) {
        agrupados.set(pid, {
          proyectoId: pid,
          proyectoNombre: pName,
          totalTrabajadores: 0,
          totalAFP: 0,
          totalSalud: 0,
          totalCesantiaTrabajador: 0,
          totalCesantiaEmpleador: 0,
          totalMutualSIS: 0,
          totalGeneral: 0
        });
      }

      const c = agrupados.get(pid)!;
      c.totalTrabajadores++;
      c.totalAFP += liq.descuentoAFP.monto || 0;
      c.totalSalud += liq.descuentoSalud.monto || 0;
      c.totalCesantiaTrabajador += liq.descuentoSeguroCesantia || 0;

      // Calcular aportes del empleador (Mutual, SIS, Cesantía Empleador)
      const ufValue = valorUF ?? 0;
      const baseCotizable = aplicarTopeImponible(liq.totalImponible, TOPE_IMPONIBLE_UF, ufValue);
      const baseCotizableCesantia = aplicarTopeImponible(liq.totalImponible, TOPE_IMPONIBLE_CESANTIA_UF, ufValue);
      
      const cesantiaEmp = Math.round(baseCotizableCesantia * getTasaCesantiaEmpleador(liq.tipoContrato));
      const mutual = Math.round(baseCotizable * TASA_MUTUAL_BASICA);
      const sis = Math.round(baseCotizable * TASA_SIS_EMPLEADOR);

      c.totalCesantiaEmpleador += cesantiaEmp;
      c.totalMutualSIS += mutual + sis;
      
      c.totalGeneral += (liq.descuentoAFP.monto || 0) + (liq.descuentoSalud.monto || 0) + 
                        (liq.descuentoSeguroCesantia || 0) + cesantiaEmp + mutual + sis;
    });

    return Array.from(agrupados.values());
  }, [liquidaciones, trabajadores, proyectos, filtroPeriodo, valorUF]);

  const filtered = costos.filter(c => c.proyectoNombre.toLowerCase().includes(search.toLowerCase()));

  const handleExportarPDF = async () => {
    if (!valorUF) {
      toast.error("Imposible calcular topes imponibles: el valor de la UF no está disponible.");
      return;
    }
    
    try {
      const { default: JsPDF } = await import("jspdf");
      // 
      const { default: autoTable } = await import("jspdf-autotable").catch(() => ({ default: null }));

      const doc = new JsPDF({ unit: "mm", format: "letter", orientation: "landscape" });
      const lm = 15;
      let y = 20;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("REPORTE DE COTIZACIONES POR OBRA", doc.internal.pageSize.width / 2, y, { align: "center" });
      
      y += 8;
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Período: ${filtroPeriodo}`, doc.internal.pageSize.width / 2, y, { align: "center" });

      y += 15;

      if (autoTable) {
        const tableData = filtered.map(c => [
          c.proyectoNombre,
          c.totalTrabajadores.toString(),
          new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(c.totalAFP),
          new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(c.totalSalud),
          new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(c.totalCesantiaTrabajador + c.totalCesantiaEmpleador),
          new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(c.totalMutualSIS),
          new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(c.totalGeneral)
        ]);

        autoTable(doc, {
          startY: y,
          head: [['Proyecto / Obra', 'Nº Trabs.', 'Total AFP', 'Total Salud', 'Total AFC (Trab+Emp)', 'Mutual + SIS', 'Total Cotizaciones']],
          body: tableData.length > 0 ? tableData : [['Sin registros', '', '', '', '', '', '']],
          theme: 'grid',
          headStyles: { fillColor: [37, 99, 235] },
          margin: { left: lm, right: lm },
        });
      } else {
        doc.text("Para exportar en formato de tabla instale jspdf-autotable.", lm, y);
      }

      doc.save(`costos_cotizaciones_${filtroPeriodo}.pdf`);
    } catch (e) {
      console.error(e);
      toast.error("Error al exportar a PDF.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-[var(--text-secondary)]">
        <Loader2 className="animate-spin mb-4" size={32} />
        <p>Calculando costos por obra...</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 font-sans pb-24">
      {indicadoresEnRespaldo && <AvisoIndicadoresRespaldo periodo={filtroPeriodo} />}
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-2">
        <div>
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">
            Costos de Cotizaciones por Obra
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">
            Desglose de aportes patronales y retenciones a trabajadores por centro de costo
            <span className="ml-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] text-xs font-semibold border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
              UF del Día: {valorUF ? new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(valorUF) : "No disponible"}
            </span>
          </p>
        </div>
        <div className="flex gap-3">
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
            Este reporte consolida las liquidaciones emitidas o pagadas. Incluye los descuentos efectuados al trabajador (AFP, Salud, AFC) y 
            los aportes de cargo exclusivo del empleador (Mutual {TASA_MUTUAL_BASICA * 100}%, SIS {TASA_SIS_EMPLEADOR * 100}%, AFC Empleador). 
            Los topes imponibles (90 UF / 135.2 UF) se calculan usando el valor de la UF al día de hoy ({valorUF ? fmt(valorUF) : "No disponible"}).
          </p>
        </div>
      </div>

      {/* TABLE */}
      {filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-[var(--bg-surface)] px-10 py-20 text-center border border-dashed border-[var(--border-default)] rounded-none">
          <Building2 size={48} className="text-[var(--text-muted)]/50 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">No hay datos para {filtroPeriodo}</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            Asegúrate de que haya liquidaciones en estado "Emitida" o "Pagada" para este período. 
            Las liquidaciones en estado "Borrador" no se contabilizan en este reporte.
          </p>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)]">Proyecto / Obra</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-center">Nº Trabs.</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total AFP</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total Salud</th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Total AFC<br/><span className="text-[9.5px] font-normal lowercase tracking-normal">(Trab + Emp)</span></th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] text-right">Mutual + SIS<br/><span className="text-[9.5px] font-normal lowercase tracking-normal">(Cargo Empleador)</span></th>
                  <th className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-primary)] text-right bg-[var(--primary)]/5">Total Cotizaciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.proyectoId} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner">
                          <Building2 size={16} className="text-[var(--text-secondary)]" />
                        </div>
                        <p className="text-[13px] font-bold text-[var(--text-primary)]">{item.proyectoNombre}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] font-medium text-center">{item.totalTrabajadores}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(item.totalAFP)}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(item.totalSalud)}</td>
                    <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(item.totalCesantiaTrabajador + item.totalCesantiaEmpleador)}</td>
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
                  <td className="px-6 py-4 text-[13px] font-mono text-right">{fmt(filtered.reduce((s, c) => s + c.totalCesantiaTrabajador + c.totalCesantiaEmpleador, 0))}</td>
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
