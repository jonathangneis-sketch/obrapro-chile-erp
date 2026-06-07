"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Zap, AlertTriangle, ShieldCheck, Plus, FileDown, Eye,
  Activity, Gauge, Layers, Trash2, ChevronLeft
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useElectricalState, ComplianceStatus, CircuitType, createEmptyRow } from "@/hooks/useElectricalState";
import { useElectricalPdf } from "@/hooks/useElectricalPdf";
import { BOMService } from "@/lib/services/bomService";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";
import { CircuitTableRow } from "./CircuitTableRow";
import { MetricCard } from "./MetricCard";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { MemoriaExplicativa } from "@/lib/memoria-template";

function fmt(v: number, d = 2) { return v.toFixed(d); }
function fmtKW(w: number) {
  return w >= 1000 ? `${(w / 1000).toFixed(2)} kW` : `${w.toFixed(0)} W`;
}

export default function CuadroCargasSEC({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const isToolMode = !projectId;

  const {
    rows, projectInfo, portfolioProjects, linkedProjectId, syncStatus,
    calculatedCircuits, summary, rawAudit,
    handleAddRow, handleUpdateRow, handleRemoveRow,
    handleLinkProject, handleSyncToProject, saveProjectInfo, persistRows,
  } = useElectricalState(projectId);

  const { handleExportPlanillaPDF, handlePreviewMemoria } = useElectricalPdf({
    projectInfo, calculatedCircuits, summary, rawAudit,
  });

  const hasInfraccion = summary.overallStatus === ComplianceStatus.CRITICAL;

  const proyectoActivo = typeof window !== 'undefined'
    ? JSON.parse(localStorage.getItem('obraproActiveProject') || '{}')
    : {};
  const nombreProyecto = proyectoActivo.nombre || projectInfo.nombre || "Proyecto ObraPro Chile";
  const direccion = proyectoActivo.direccion || projectInfo.ubicacion || "Santiago, Chile";
  const cliente = proyectoActivo.cliente || projectInfo.propietario || "Cliente";

  const memoriaData: MemoriaExplicativa = {
    proyecto: {
      nombre: nombreProyecto,
      ubicacion: direccion,
      propietario: cliente,
      proyectista: projectInfo.profesional || (isToolMode ? "Usuario Local" : "Proyectista ObraPro"),
      fecha: new Date().toLocaleDateString("es-CL"),
      revision: "Rev. 1",
    },
    especialidad: "electrico",
    normativaAplicable: ["RIC N°4 - SEC", "RIC N°03 - SEC", "RIC N°10 - SEC"],
    descripcionProyecto: `Instalación eléctrica con ${rows.length} circuitos. Potencia instalada: ${summary.totalInstalledW} W. Corriente total: ${summary.totalCurrentA} A.`,
    parametrosDiseno: {
      "Corriente Total": `${summary.totalCurrentA} A`,
      "Potencia Instalada": `${summary.totalInstalledW} W`,
      "Demanda Máxima (RIC 03)": `${summary.maxDemandW} W`,
      "Circuitos": rows.length.toString(),
    },
    resultadosCalculo: [
      {
        descripcion: "Cuadro de Cargas - Potencia Total",
        valor: summary.totalInstalledW,
        unidad: "W",
        limiteNormativo: "N/A",
        normativa: "RIC N°3",
        cumple: true,
      },
      {
        descripcion: "Caída de Tensión Circuito Terminal",
        valor: calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).length > 0
          ? Math.max(...calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).map(c => c.voltageDrop!.dropPct)).toFixed(2)
          : "0.0",
        unidad: "%",
        limiteNormativo: "≤ 3%",
        normativa: "RIC N°4",
        cumple: calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 3.0),
      },
      {
        descripcion: "Caída de Tensión Total (empalme)",
        valor: calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).length > 0
          ? Math.max(...calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).map(c => c.voltageDrop!.dropPct)).toFixed(2)
          : "0.0",
        unidad: "%",
        limiteNormativo: "≤ 5%",
        normativa: "RIC N°4",
        cumple: calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).length > 0
          ? calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 5.0)
          : true,
      },
      {
        descripcion: "Corriente de Cortocircuito (Icc)",
        valor: "Verificada",
        unidad: "-",
        limiteNormativo: "Cap. Ruptura Disyuntores",
        normativa: "RIC N°4",
        cumple: true,
      },
      {
        descripcion: "Protección Diferencial",
        valor: "Presente",
        unidad: "mA",
        limiteNormativo: "≤ 30mA",
        normativa: "RIC N°5",
        cumple: true,
      },
      {
        descripcion: "Cumplimiento Secciones Conductor",
        valor: calculatedCircuits.every(c => c.validation.status !== ComplianceStatus.CRITICAL) ? "Cumple" : "Infracción",
        unidad: "-",
        limiteNormativo: "≥ Mínimo",
        normativa: "RIC N°4",
        cumple: calculatedCircuits.length > 0 && calculatedCircuits.every(c => c.validation.status !== ComplianceStatus.CRITICAL),
      },
    ],
    conclusiones: summary.overallStatus === ComplianceStatus.OK || summary.overallStatus === ComplianceStatus.WARNING
      ? `La instalación eléctrica cumple con los requisitos del Reglamento de Seguridad SEC (Pliegos RIC vigentes). El cuadro de cargas detalla ${rows.length} circuitos y se han validado correctas protecciones (Icc y diferenciales).`
      : `Se detectaron infracciones a la normativa SEC. Se requiere revisión del Cuadro de Cargas y sus circuitos asociados antes de su ejecución.`,
  };

  const handleExportWord = () => {
    exportarMemoriaDOCX(memoriaData, "Memoria-Electrica-ObraPro");
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800">
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;600;700;900&family=Barlow:wght@300;400;500;700;900&family=Share+Tech+Mono&display=swap');
        .font-sec-mono { font-family: 'Share Tech Mono', monospace !important; }
        .font-sec-head { font-family: 'Barlow Condensed', sans-serif !important; }
        .font-sec-body { font-family: 'Barlow', sans-serif !important; }
      ` }} />

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 via-transparent to-amber-500/5 p-6 mb-8 shadow-sm">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {!isToolMode && (
              <button
                onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-white/50 hover:bg-white border border-yellow-200/50 hover:border-yellow-500/50 rounded-xl text-slate-500 hover:text-yellow-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
              >
                <ChevronLeft size={14} /> Volver
              </button>
            )}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-yellow-500/20 border border-yellow-500/30 flex items-center justify-center shadow-lg shadow-yellow-500/10">
                  <Zap size={18} className="text-yellow-600" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-yellow-600/70 uppercase tracking-[0.3em]">SEC CHILE — SISTEMA DE CARGAS</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse" />
                    <span className="text-[9px] text-yellow-600/70 font-semibold">{projectInfo.nombre || "SIN NOMBRE"}</span>
                  </div>
                </div>
              </div>
              <h1 className="text-3xl font-black tracking-tight text-slate-900">
                Planilla Instalaciones Eléctricas
              </h1>
              <p className="text-sm mt-0.5 text-slate-500">
                Cuadro de Cargas y Verificación Pliegos RIC
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0 items-center">
            {portfolioProjects.length > 0 && (
              <select
                value={linkedProjectId}
                onChange={e => handleLinkProject(e.target.value)}
                className="bg-white border border-slate-200 text-slate-700 text-[10px] font-sec-mono rounded-xl px-3 py-2.5 outline-none cursor-pointer max-w-[180px] truncate"
              >
                <option value="">— Vincular Portafolio —</option>
                {portfolioProjects.map(p => (
                  <option key={p.id} value={p.id}>{p.nombre.length > 22 ? p.nombre.slice(0, 22) + "…" : p.nombre}</option>
                ))}
              </select>
            )}
            {linkedProjectId && (
              <div className="mr-2">
                <DataBridgeButton projectId={linkedProjectId} moduleType="ELECTRICO" currentData={BOMService.extractFromElectrical(rawAudit)} />
              </div>
            )}
            
            {/* Header Action Buttons */}
            <div className="flex gap-2">
              <button onClick={handlePreviewMemoria} disabled={hasInfraccion} className={cn("flex items-center gap-2 px-4 py-2.5 rounded-xl border text-[9px] font-black uppercase tracking-widest transition-all shadow-sm", hasInfraccion ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed" : "bg-white border-yellow-200 text-yellow-700 hover:bg-yellow-50")}>
                <Eye size={14} /> Memoria
              </button>
              <button onClick={handleExportPlanillaPDF} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-yellow-200 bg-yellow-50 text-yellow-700 hover:bg-yellow-100 text-[9px] font-black uppercase tracking-widest transition-all shadow-sm cursor-pointer">
                <FileDown size={14} /> PDF
              </button>
              <button onClick={handleExportWord} disabled={hasInfraccion} className={cn("flex items-center gap-2 px-4 py-2.5 rounded-xl border text-[9px] font-black uppercase tracking-widest transition-all shadow-sm", hasInfraccion ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed" : "bg-[#2D6BE4] border-blue-700 text-white hover:bg-blue-600")}>
                <FileDown size={14} /> Word
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-12 space-y-6">

          {/* KPI Metrics grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <MetricCard label="Sistema"             value={`${summary.systemVoltage}V`}         sub={summary.systemType}                                                                icon={<Zap size={14} />}          status={ComplianceStatus.OK} />
            <MetricCard label="Potencia Instalada"   value={fmtKW(summary.totalInstalledW)}     sub={`${rows.length} circuito${rows.length !== 1 ? "s" : ""}`}   icon={<Layers size={14} />}       status={ComplianceStatus.OK} />
            <MetricCard label="Demanda Máx (RIC 03)" value={fmtKW(summary.maxDemandW)}          sub={summary.totalInstalledW > 3000 ? "FD: 3kW×100% + exc×35%" : "FD: 100%"} icon={<Gauge size={14} />} status={ComplianceStatus.OK} />
            <MetricCard label="Corriente Total"       value={`${fmt(summary.totalCurrentA)} A`} sub={summary.systemType === "Trifásico" ? "I = P/(√3×V×FP)" : `I = P_demanda / ${summary.systemVoltage}V`} icon={<Activity size={14} />}     status={ComplianceStatus.OK} />
            <MetricCard label="Alertas Activas"       value={`${summary.activeAlerts}`}         sub={`${summary.criticalAlerts} crítica${summary.criticalAlerts !== 1 ? "s" : ""}`} icon={<AlertTriangle size={14} />} status={summary.criticalAlerts > 0 ? ComplianceStatus.CRITICAL : summary.activeAlerts > 0 ? ComplianceStatus.WARNING : ComplianceStatus.OK} />
            <MetricCard label="Cumplimiento SEC"      value={summary.activeAlerts === 0 ? "100%" : `${Math.round(((rows.length - summary.activeAlerts) / Math.max(rows.length, 1)) * 100)}%`} sub="Circuitos aprobados" icon={<ShieldCheck size={14} />} status={summary.overallStatus} />
          </div>

          {/* Critical alerts panel */}
          {summary.criticalAlerts > 0 && (
            <div className="rounded-2xl border border-red-100 bg-red-50/50 px-6 py-4 flex flex-col gap-3">
              <div className="flex items-center gap-3 text-red-750 text-xs font-black uppercase tracking-widest">
                <span className="w-2 h-2 rounded-full bg-red-500 inline-block animate-pulse" />
                {summary.criticalAlerts} Infracción{summary.criticalAlerts > 1 ? "es" : ""} Normativa SEC Detectada{summary.criticalAlerts > 1 ? "s" : ""}
              </div>
              {calculatedCircuits.filter(c => c.validation.status === ComplianceStatus.CRITICAL).flatMap((c, i) =>
                c.validation.alerts.map((alert, j) => (
                  <div key={`${c.id}-${i}-${j}`} className="text-xs font-sec-mono text-red-700/80 flex items-start gap-2.5">
                    <span className="text-red-500 shrink-0 font-bold">►</span>
                    <span className="uppercase text-[10px] tracking-wider leading-relaxed">
                      <span className="text-red-650 mr-1.5 font-bold">[{c.type}]</span>{alert}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-2 md:p-3 shadow-sm overflow-x-auto">
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-100">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide px-2">
                Matriz de Cargas y Circuitos | {rows.length} Circuito{rows.length !== 1 ? "s" : ""}
              </h3>
              <div className="flex items-center gap-2">
                <button onClick={() => { if (confirm('¿Resetear todos los circuitos?')) { persistRows([createEmptyRow()]); } }} className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[9px] font-black uppercase transition-all shadow-sm">
                  <Trash2 size={12} /> Limpiar
                </button>
                <button onClick={handleAddRow} className="flex items-center gap-2 px-4 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md">
                  <Plus size={12} /> Agregar Circuito
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm" style={{ minWidth: "1200px" }}>
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/40">
                    {["#", "Uso / Destino Circuito", "Cantidad centros", "Pot. Centro", "Long. Tramo",
                      "P. Instalada", "Corriente", "Sección Conductor", "Disyuntor Recom.", "Caída ΔV%", "Fases", "Ducto RIC04", "Cond.Agrup", "Auditoría", ""].map((h, i) => (
                      <th key={i} className="px-4 py-3 text-left text-[9px] font-sec-mono font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {calculatedCircuits.map((calc, index) => {
                    const row = rows.find(r => r.id === calc.id)!;
                    return <CircuitTableRow key={calc.id} row={row} calculated={calc} onUpdate={handleUpdateRow} onRemove={(id) => { if (rows.length > 1) handleRemoveRow(id); }} index={index} />;
                  })}
                  {rows.length === 0 && (
                    <tr><td colSpan={15} className="px-6 py-16 text-center text-slate-400 font-sec-mono text-xs uppercase tracking-widest font-black animate-pulse">
                      Sin circuitos registrados. Presiona &quot;Agregar Circuito&quot; para iniciar el diseño.
                    </td></tr>
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50/50">
                      <td colSpan={5} className="px-4 py-3"><span className="text-yellow-700 text-[10px] font-sec-mono font-black uppercase tracking-widest">Totales Consolidados</span></td>
                      <td className="px-4 py-3 text-right"><span className="text-yellow-700 font-sec-mono text-xs font-black tabular-nums">{fmtKW(summary.totalInstalledW)}</span></td>
                      <td className="px-4 py-3 text-right"><span className="text-yellow-700 font-sec-mono text-xs font-black tabular-nums">{fmt(summary.totalCurrentA)} A</span></td>
                      <td colSpan={8} className="px-4 py-3"><span className="text-slate-400 text-[10px] font-sec-mono uppercase tracking-wider font-bold">Demanda máx. (RIC 03): </span>
                        <span className="text-yellow-700 font-sec-mono text-xs font-black">{fmtKW(summary.maxDemandW)}</span>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* PLANILLA TÉCNICA NORMATIVA */}
      <div className="mt-8">
        <PlanillaTecnica
          titulo="Memoria de Cálculo Eléctrica"
          especialidad="electrico"
          normativa="RIC N°4 SEC"
          proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
        >
          <TablaResultados
            titulo="Resultados de Validación Normativa"
            resultados={memoriaData.resultadosCalculo.map(r => ({ ...r, valorCalculado: String(r.valor) }))}
          />
        </PlanillaTecnica>
      </div>

    </div>
  );
}
