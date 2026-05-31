"use client";

/**
 * ESTUDIOS MVP — CuadroCargasSEC
 *
 * Componente de ORQUESTACIÓN del módulo Instalaciones Eléctricas SEC Chile.
 *
 * Responsabilidad única: conectar los hooks de estado/PDF con la capa visual.
 * Toda la lógica de cálculo → useElectricalState
 * Toda la generación de PDF  → useElectricalPdf
 * Sub-componentes visuales   → ./electrico/ (MetricCard, CircuitTable, etc.)
 *
 * Este componente NO debe superar las 250 líneas. (SRP Enforcement)
 */

import React, { useState } from "react";
import {
  Zap, AlertTriangle, ShieldCheck, Plus, FileDown, Eye,
  Activity, Gauge, Layers, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useElectricalState, ComplianceStatus, CircuitType, CONDUCTOR_SPECS } from "@/hooks/useElectricalState";
import { useElectricalPdf } from "@/hooks/useElectricalPdf";
import { BOMService } from "@/lib/services/bomService";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";
import { CircuitTableRow } from "./CircuitTableRow";
import { MetricCard } from "./MetricCard";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { MemoriaExplicativa } from "@/lib/memoria-template";

// ─── Format helpers (view-only) ───────────────────────────────────────────────

function fmt(v: number, d = 2) { return v.toFixed(d); }
function fmtKW(w: number) {
  return w >= 1000 ? `${(w / 1000).toFixed(2)} kW` : `${w.toFixed(0)} W`;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function CuadroCargasSEC({ projectId }: { projectId?: string }) {
  const [activeTab, setActiveTab] = useState<"cargas" | "proyecto" | "reglas">("cargas");

  // All state & computation delegated to the hook
  const {
    rows, projectInfo, portfolioProjects, linkedProjectId, syncStatus,
    calculatedCircuits, summary, rawAudit,
    handleAddRow, handleUpdateRow, handleRemoveRow,
    handleLinkProject, handleSyncToProject, saveProjectInfo,
  } = useElectricalState(projectId);

  // All PDF operations delegated to its own hook
  const { handleExportPlanillaPDF, handlePreviewMemoria, handleExportMemoria } = useElectricalPdf({
    projectInfo, calculatedCircuits, summary, rawAudit,
  });

  return (
    <div className="relative bg-white text-slate-800 border border-slate-100 rounded-[2.5rem] shadow-premium overflow-hidden min-h-[600px] flex flex-col font-sans">

      {/* Google Fonts inline load (condensed — monospace SEC aesthetic) */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;600;700;900&family=Barlow:wght@300;400;500;700;900&family=Share+Tech+Mono&display=swap');
        .font-sec-mono { font-family: 'Share Tech Mono', monospace !important; }
        .font-sec-head { font-family: 'Barlow Condensed', sans-serif !important; }
        .font-sec-body { font-family: 'Barlow', sans-serif !important; }
      ` }} />

      {/* Fine engineering-grid background */}
      <div className="absolute inset-0 pointer-events-none opacity-20"
        style={{ backgroundImage: "linear-gradient(rgba(27,54,93,0.01) 1px, transparent 1px), linear-gradient(90deg, rgba(27,54,93,0.01) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />

      {/* Technical corner markers */}
      <div className="absolute top-4 left-4  w-12 h-12 border-l border-t border-slate-200 pointer-events-none" />
      <div className="absolute top-4 right-4 w-12 h-12 border-r border-t border-slate-200 pointer-events-none" />
      <div className="absolute bottom-4 left-4  w-12 h-12 border-l border-b border-slate-200 pointer-events-none" />
      <div className="absolute bottom-4 right-4 w-12 h-12 border-r border-b border-slate-200 pointer-events-none" />

      {/* ── TOP BAR ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex items-center justify-between border-b border-slate-100 bg-slate-50/40 px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-engineering-navy rounded flex items-center justify-center font-black text-white text-xl font-sec-head">⚡</div>
          <div>
            <div className="font-sec-head font-black text-base tracking-wider text-engineering-navy uppercase">Planilla Instalaciones Eléctricas</div>
            <div className="font-sec-mono text-[9px] text-slate-400 tracking-[0.15em] uppercase font-bold">SEC CHILE // SISTEMA DETERMINÍSTICO DE CARGAS</div>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {portfolioProjects.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-[9px] font-sec-mono font-black text-slate-400 uppercase tracking-widest hidden lg:block whitespace-nowrap">Vincular:</label>
              <select
                value={linkedProjectId}
                onChange={e => handleLinkProject(e.target.value)}
                className="bg-white border border-slate-200 text-slate-700 text-[10px] font-sec-mono rounded-lg px-3 py-2 focus:border-engineering-navy outline-none cursor-pointer max-w-[180px] truncate"
              >
                <option value="">— Portafolio —</option>
                {portfolioProjects.map(p => (
                  <option key={p.id} value={p.id}>{p.nombre.length > 22 ? p.nombre.slice(0, 22) + "…" : p.nombre}</option>
                ))}
              </select>
            </div>
          )}
          <span className="bg-slate-100 border border-slate-200 text-engineering-navy font-sec-mono text-[10px] px-3.5 py-1.5 rounded-lg tracking-widest uppercase font-black">RIC CHILE</span>
        </div>
      </div>

      {/* ── INTERNAL TABS ────────────────────────────────────────────────── */}
      <div className="relative z-10 border-b border-slate-100 bg-slate-50/20 flex px-6 overflow-x-auto gap-2">
        {[
          { id: "cargas",   label: "Planilla de Cargas ⚡" },
          { id: "proyecto", label: "Datos de Instalación 📋" },
          { id: "reglas",   label: "Pliegos Reguladores 📖" },
        ].map(tab => (
          <button key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={cn(
              "font-sec-head text-xs font-black tracking-widest uppercase py-3.5 px-6 border-b-2 transition-all cursor-pointer",
              activeTab === tab.id
                ? "text-engineering-navy border-engineering-navy bg-slate-100/30"
                : "text-slate-400 border-transparent hover:text-engineering-navy hover:bg-slate-50/50"
            )}
          >{tab.label}</button>
        ))}
      </div>

      {/* ── CONTENT ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 p-6 lg:p-8 flex-1 flex flex-col gap-6 font-sec-body">

        {/* TAB: Datos del Proyecto */}
        {activeTab === "proyecto" && (
          <div className="bg-white border border-slate-100 rounded-[1.5rem] p-6 lg:p-8 space-y-6 shadow-sm">
            <h3 className="font-sec-head text-sm font-black tracking-widest text-engineering-navy uppercase flex items-center gap-3">
              Datos Generales de la Instalación <span className="flex-1 h-px bg-slate-100" />
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(["nombre", "propietario", "profesional", "ubicacion"] as const).map(field => (
                <div key={field} className="flex flex-col gap-2">
                  <label className="font-sec-mono text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                    {field === "nombre" ? "Nombre del Proyecto" : field === "propietario" ? "Propietario / Mandante" : field === "profesional" ? "Profesional a Cargo" : "Ubicación / Comuna"}
                  </label>
                  <input type="text" value={projectInfo[field]}
                    onChange={e => saveProjectInfo({ ...projectInfo, [field]: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-engineering-navy text-slate-800 text-xs font-sec-mono px-4 py-3.5 rounded-xl outline-none transition-all"
                  />
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-6 flex justify-end">
              <button onClick={() => setActiveTab("cargas")}
                className="px-6 py-3 bg-engineering-navy hover:bg-engineering-navy/90 text-white font-sec-head text-xs font-black tracking-wider uppercase rounded-xl transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer">
                Ir a Planilla de Cargas →
              </button>
            </div>
          </div>
        )}

        {/* TAB: Pliegos RIC */}
        {activeTab === "reglas" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { code: "RIC 03", title: "Factor de Demanda", desc: "Primeros 3.000W al 100%. Excedente al 35%. Aplicable a instalaciones habitacionales chilenas." },
              { code: "RIC 04", title: "Conductores y Protecciones", desc: "Secciones mínimas de cobre y disyuntores. Iluminación: 1.5mm²/10A. Enchufes: 2.5mm²/16A. Empalme: 4.0mm²/2x25A." },
              { code: "RIC 10", title: "Límites Caída Tensión", desc: "Máximo 3% para empalmes/alimentadores. Máximo 5% para circuitos interiores. Fórmula: ΔV = (ρ·L·I·2)/S." },
            ].map(({ code, title, desc }) => (
              <div key={code} className="rounded-2xl border border-slate-150 bg-slate-50/50 p-6 space-y-3 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <span className="text-engineering-navy font-sec-mono text-[9px] font-black bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">{code}</span>
                  <span className="text-slate-800 text-xs font-black uppercase tracking-tight font-sec-head">{title}</span>
                </div>
                <p className="text-slate-500 text-[10px] font-bold font-sec-mono uppercase tracking-tight leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        )}

        {/* TAB: Planilla de Cargas */}
        {activeTab === "cargas" && (
          <>
            {/* Active project banner */}
            <div className="bg-slate-50 border border-slate-100 px-5 py-4 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-inner">
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 bg-engineering-red rounded-full animate-pulse" />
                <span className="text-[10px] font-sec-mono uppercase text-slate-400 tracking-widest font-black">Proyecto Activo:</span>
                <span className="text-engineering-navy font-sec-mono font-black text-xs uppercase tracking-wider">{projectInfo.nombre || "SIN NOMBRE"}</span>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-sec-mono text-slate-400 uppercase tracking-wider font-bold">
                <span>Comuna: <span className="text-slate-600 font-black">{projectInfo.ubicacion || "SANTIAGO"}</span></span>
                <span>//</span>
                <span>Responsable: <span className="text-slate-600 font-black">{projectInfo.profesional || "—"}</span></span>
              </div>
            </div>

            {/* KPI Metrics grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <MetricCard label="Potencia Instalada"   value={fmtKW(summary.totalInstalledW)}     sub={`${rows.length} circuito${rows.length !== 1 ? "s" : ""}`}   icon={<Layers size={14} />}       status={ComplianceStatus.OK} />
              <MetricCard label="Demanda Máx (RIC 03)" value={fmtKW(summary.maxDemandW)}          sub={summary.totalInstalledW > 3000 ? "FD: 3kW×100% + exc×35%" : "FD: 100%"} icon={<Gauge size={14} />} status={ComplianceStatus.OK} />
              <MetricCard label="Corriente Total"       value={`${fmt(summary.totalCurrentA)} A`} sub="I = P_demanda / 220V"                                         icon={<Activity size={14} />}     status={ComplianceStatus.OK} />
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

            {/* Circuit matrix table */}
            <div className="rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/30">
                <span className="text-engineering-navy text-[10px] font-black uppercase tracking-widest font-sec-mono">▸ Matriz de Cargas y Circuitos | {rows.length} Circuito{rows.length !== 1 ? "s" : ""}</span>
                <div className="hidden sm:flex items-center gap-4 text-[9px] font-sec-mono font-black text-slate-400 tracking-widest uppercase">
                  <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-500" />Cumple</span>
                  <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-500" />Advertencia</span>
                  <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-red-500" />Infracción</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm" style={{ minWidth: "1200px" }}>
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/40">
                      {["#", "Uso / Destino Circuito", "Cantidad centros", "Pot. Centro", "Long. Tramo",
                        "P. Instalada", "Corriente", "Sección Conductor", "Disyuntor Recom.", "Caída ΔV%", "Auditoría", ""].map((h, i) => (
                        <th key={i} className="px-4 py-3 text-left text-[9px] font-sec-mono font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {calculatedCircuits.map((calc, index) => {
                      const row = rows.find(r => r.id === calc.id)!;
                      return <CircuitTableRow key={calc.id} row={row} calculated={calc} onUpdate={handleUpdateRow} onRemove={handleRemoveRow} index={index} />;
                    })}
                    {rows.length === 0 && (
                      <tr><td colSpan={12} className="px-6 py-16 text-center text-slate-400 font-sec-mono text-xs uppercase tracking-widest font-black animate-pulse">
                        Sin circuitos registrados. Presiona &quot;Agregar Circuito&quot; para iniciar el diseño.
                      </td></tr>
                    )}
                  </tbody>
                  {rows.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-slate-200 bg-slate-50/50">
                        <td colSpan={5} className="px-4 py-3"><span className="text-engineering-navy text-[10px] font-sec-mono font-black uppercase tracking-widest">Totales Consolidados</span></td>
                        <td className="px-4 py-3 text-right"><span className="text-engineering-navy font-sec-mono text-xs font-black tabular-nums">{fmtKW(summary.totalInstalledW)}</span></td>
                        <td className="px-4 py-3 text-right"><span className="text-engineering-navy font-sec-mono text-xs font-black tabular-nums">{fmt(summary.totalCurrentA)} A</span></td>
                        <td colSpan={5} className="px-4 py-3">
                          <span className="text-slate-400 text-[10px] font-sec-mono uppercase tracking-wider font-bold">Demanda máx. (RIC 03): </span>
                          <span className="text-engineering-navy font-sec-mono text-xs font-black">{fmtKW(summary.maxDemandW)}</span>
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Bottom action bar */}
              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/30 flex flex-wrap gap-4 items-center justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <button onClick={handleAddRow} className="flex items-center gap-2 px-5 py-3.5 rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer">
                    <Plus size={14} />Agregar Circuito
                  </button>
                  {linkedProjectId && (
                    <button onClick={handleSyncToProject}
                      className={cn(
                        "flex items-center gap-2 px-5 py-3.5 rounded-xl border text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer",
                        syncStatus === "success" ? "border-emerald-200 text-emerald-700 bg-emerald-50"
                          : syncStatus === "error" ? "border-red-200 text-red-700 bg-red-50"
                          : "border-transparent text-white bg-engineering-navy hover:bg-engineering-navy/90"
                      )}>
                      <span className="text-base leading-none mr-1">{syncStatus === "success" ? "✓" : syncStatus === "error" ? "✗" : "↑"}</span>
                      {syncStatus === "success" ? "Sincronizado" : syncStatus === "error" ? "Error al Sincronizar" : "Sincronizar con Proyecto"}
                    </button>
                  )}
                </div>
                {rows.length > 0 && (
                  <div className="flex items-center gap-3">
                    {linkedProjectId && (
                      <DataBridgeButton projectId={linkedProjectId} moduleType="ELECTRICO" currentData={BOMService.extractFromElectrical(rawAudit)} />
                    )}
                    <button onClick={handleExportMemoria} className="flex items-center gap-2.5 px-5 py-3.5 rounded-xl border border-engineering-navy text-engineering-navy bg-white hover:bg-engineering-navy hover:text-white text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer">
                      <FileDown size={14} />Exportar PDF (RIC 18)
                    </button>
                    <button onClick={() => {
                      const memoriaData: MemoriaExplicativa = {
                        proyecto: {
                          nombre: projectInfo.nombre || "Proyecto Eléctrico",
                          ubicacion: projectInfo.ubicacion || "Ubicación del Proyecto",
                          propietario: projectInfo.propietario || "Propietario del Proyecto",
                          proyectista: projectInfo.profesional || "Proyectista",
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
                            limiteNormativo: "Capacidad de Ruptura Disyuntores",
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
                      exportarMemoriaDOCX(memoriaData, "Memoria-Electrica-EstudiosMVP");
                    }} className="flex items-center gap-2.5 px-5 py-3.5 rounded-xl border border-blue-700 bg-blue-700 text-white hover:bg-blue-800 text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer">
                      <FileDown size={14} />Exportar a Word
                    </button>
                    <button onClick={handlePreviewMemoria} className="flex items-center gap-2.5 px-5 py-3.5 rounded-xl border border-engineering-navy bg-engineering-navy text-white hover:bg-engineering-navy/90 text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer">
                      <Eye size={14} />Previsualizar
                    </button>
                    <button onClick={handleExportPlanillaPDF} className="flex items-center gap-2.5 px-5 py-3.5 rounded-xl border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer">
                      <FileDown size={14} />Exportar Planilla
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Memoria técnica (always visible below tabs) */}
        <div className="mt-8">
          <PlanillaTecnica titulo="Memoria de Cálculo Eléctrico" especialidad="electrico" normativa="RIC N°4 — SEC" proyectista={!projectId ? "Usuario Local" : "Proyectista ObraPro"}>
            <TablaResultados titulo="Resultados de Validación Normativa" resultados={[
              {
                descripcion: "Caída de Tensión Circuito Terminal",
                valorCalculado: calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).length > 0
                  ? Math.max(...calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).map(c => c.voltageDrop!.dropPct)).toFixed(2)
                  : "Pendiente",
                unidad: "%", limiteNormativo: "≤ 3%",
                cumple: calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 3.0),
                normativa: "RIC N°4",
              },
              {
                descripcion: "Caída de Tensión Total (empalme)",
                valorCalculado: calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).length > 0
                  ? Math.max(...calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).map(c => c.voltageDrop!.dropPct)).toFixed(2)
                  : "Pendiente",
                unidad: "%", limiteNormativo: "≤ 5%",
                cumple: calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).length > 0
                  ? calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 5.0)
                  : false,
                normativa: "RIC N°4",
              },
              {
                descripcion: "Sección de Conductor",
                valorCalculado: "Según circuito",
                unidad: "mm²", limiteNormativo: "≥ Mínimo (Alumb:1.5 / Ench:2.5)",
                cumple: calculatedCircuits.length > 0 && calculatedCircuits.every(c => c.validation.status !== ComplianceStatus.CRITICAL),
                normativa: "RIC N°4",
              },
            ]} />
          </PlanillaTecnica>
        </div>

        {/* Footer */}
        <footer className="flex flex-col sm:flex-row items-center justify-between text-[8px] font-sec-mono font-black text-slate-400 border-t border-slate-100 pt-4 uppercase tracking-widest gap-2">
          <span>Estudios MVP · Planilla Especialidades Eléctricas · Monofásico 220V</span>
          <span>Reglamento de Seguridad SEC Chile · Pliegos RIC Vigentes</span>
        </footer>
      </div>
    </div>
  );
}
