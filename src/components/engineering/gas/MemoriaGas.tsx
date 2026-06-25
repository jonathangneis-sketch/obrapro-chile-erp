"use client";

import React, { useState, useEffect, useMemo, startTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Flame,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  Activity,
  FileDown,
  Eye,
  X,
  Database,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GasEngine,
  GasSection,
  GasType,
  GasFittings,
  GAS_PROPERTIES,
} from "@/lib/engines/gas";
import { StatusBadge } from "@/components/kernel/BaseElements";
import EnterpriseDataGrid, { DataGridColumn } from "@/components/ui/EnterpriseDataGrid";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { cn } from "@/lib/utils";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";
import { exportarMemoriaPDF } from "@/lib/export/exportPDF";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { MemoriaExplicativa } from "@/lib/memoria-template";
import { projectService } from "@/lib/services/projectService";

export const GAS_ARTIFACTS = [
  { id: "cocina_4", name: "Cocina 4 Platos", powerKw: 10, caudalM3h: 1.2 },
  { id: "calefon_11", name: "Calefón 11L", powerKw: 20, caudalM3h: 2.4 },
  { id: "caldera_mural", name: "Caldera Mural 24kW", powerKw: 24, caudalM3h: 2.8 }
];

let _gasUidCtr = 0;
function uid(): string { return `gas_${++_gasUidCtr}`; }

function buildDefaultSegment(): GasSection & { artefacto: string } {
  return {
    id: uid(),
    name: "T-01",
    lengthPhysicalMeters: 5,
    diameterMm: 15,
    flowRateM3h: 1.2,
    artefacto: "Cocina 4 Platos",
    fittings: { codos90: 2, codos45: 0, teesFlujoDirecto: 0, teesFlujoDerivado: 1, llavesPaso: 1 }
  };
}

export default function MemoriaGas({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_gas_v3";
  const isToolMode = !projectId;

  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("PROYECTO DESCONOCIDO");
  const [gasType, setGasType] = useState<GasType>("GLP");
  const [segments, setSegments] = useState<(GasSection & { artefacto: string })[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"IDLE" | "SAVING" | "SUCCESS" | "ERROR">("IDLE");

  useEffect(() => {
    startTransition(() => {
      try {
        const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (!isToolMode) {
            setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
            const currentSpecs = Array.isArray(parsed.especialidades) ? parsed.especialidades : [];
            if (!currentSpecs.includes("Gas")) {
              parsed.especialidades = [...currentSpecs, "Gas"];
              localStorage.setItem(`project_data_${effectiveProjectId}`, JSON.stringify(parsed));
            }
          }
          if (parsed.gas_v3 && Array.isArray(parsed.gas_v3.segments)) {
            setSegments(parsed.gas_v3.segments);
            setGasType(parsed.gas_v3.gasType || "GLP");
          } else {
            setSegments([buildDefaultSegment()]);
          }
        } else {
          setSegments([buildDefaultSegment()]);
        }
      } catch (err) {
        console.error("Error loading gas data:", err);
      } finally {
        setLoading(false);
      }
    });
  }, [effectiveProjectId, isToolMode]);

  const saveState = (updatedSegments: (GasSection & { artefacto: string })[], type: GasType) => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.gas_v3 = { segments: updatedSegments, gasType: type };
      localStorage.setItem(`project_data_${effectiveProjectId}`, JSON.stringify(parsed));
      setSyncStatus("IDLE"); // Reset sync status when local changes occur
    } catch (err) {
      console.error("Error saving gas data:", err);
    }
  };

  const saveToCloud = async () => {
    if (isToolMode) {
      alert("En modo herramienta (standalone) no se guarda en Firestore. Los datos están localmente persistidos.");
      return;
    }
    try {
      setIsSaving(true);
      setSyncStatus("SAVING");
      await projectService.saveGasData(effectiveProjectId, { segments, gasType });
      setSyncStatus("SUCCESS");
      setTimeout(() => setSyncStatus("IDLE"), 3000);
    } catch (error) {
      console.error("Error saving to Firestore", error);
      setSyncStatus("ERROR");
    } finally {
      setIsSaving(false);
    }
  };

  const result = useMemo(() => {
    if (segments.length === 0) return null;
    return GasEngine.auditNetwork(segments, gasType);
  }, [segments, gasType]);

  const handleCircuitsChange = (newData: Record<string, unknown>[]) => {
    const newSegs: (GasSection & { artefacto: string })[] = newData.map((row, i) => {
      const art = GAS_ARTIFACTS.find(a => a.name === row.artefacto);
      return {
        id: segments[i]?.id || uid(),
        name: String(row.tramo ?? ''),
        artefacto: String(row.artefacto ?? ''),
        lengthPhysicalMeters: Number(row.lengthPhysicalMeters) || 5,
        diameterMm: Number(row.diameterMm) || 15,
        flowRateM3h: art ? art.caudalM3h : 0,
        fittings: {
          codos90: Number(row.codos90) || 0,
          codos45: Number(row.codos45) || 0,
          teesFlujoDirecto: Number(row.teesDirecto) || 0,
          teesFlujoDerivado: Number(row.teesDerivado) || 0,
          llavesPaso: Number(row.llaves) || 0,
        }
      };
    });
    setSegments(newSegs);
    saveState(newSegs, gasType);
  };

  const addSegment = () => {
    const newSegs = [...segments, buildDefaultSegment()];
    setSegments(newSegs);
    saveState(newSegs, gasType);
  };

  const deleteSegment = (idx: number) => {
    if (segments.length <= 1) return;
    const newSegs = segments.filter((_, i) => i !== idx);
    setSegments(newSegs);
    saveState(newSegs, gasType);
  };

  const gridColumns: DataGridColumn[] = [
    { key: "tramo", label: "Tramo", type: "text", width: "10%" },
    { key: "artefacto", label: "Artefacto a Gas", type: "select", options: GAS_ARTIFACTS.map(a => a.name), width: "12%" },
    { key: "lengthPhysicalMeters", label: "L. Real (m)", type: "number", width: "8%" },
    { key: "diameterMm", label: "Diámetro (mm)", type: "number", width: "8%" },
    { key: "codos90", label: "Codos 90°", type: "number", width: "8%" },
    { key: "codos45", label: "Codos 45°", type: "number", width: "8%" },
    { key: "teesDirecto", label: "Tee Dir.", type: "number", width: "8%" },
    { key: "teesDerivado", label: "Tee Der.", type: "number", width: "8%" },
    { key: "llaves", label: "Llaves Paso", type: "number", width: "8%" },
    { key: "caudal", label: "Caudal (m³/h)", type: "number", readOnly: true, width: "8%" },
    { key: "perdida", label: "dP (mbar)", type: "number", readOnly: true, width: "8%" },
    { key: "status", label: "DS66", type: "text", readOnly: true, width: "6%", renderCell: (val) => (
      <div className="flex justify-center items-center w-full h-full">
        {val === "CUMPLE" ? (
          <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center" title="CUMPLE DS 66">
            <CheckCircle2 size={14} />
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center animate-pulse" title="NO CUMPLE">
            <AlertTriangle size={14} />
          </div>
        )}
      </div>
    )}
  ];

  const gridData = useMemo(() => {
    if (!result) return [];
    return segments.map((s, i) => {
      const aud = result.sections.find(audSec => audSec.id === s.id);
      return {
        tramo: s.name,
        artefacto: s.artefacto,
        lengthPhysicalMeters: s.lengthPhysicalMeters,
        diameterMm: s.diameterMm,
        codos90: s.fittings.codos90,
        codos45: s.fittings.codos45,
        teesDirecto: s.fittings.teesFlujoDirecto,
        teesDerivado: s.fittings.teesFlujoDerivado,
        llaves: s.fittings.llavesPaso,
        caudal: s.flowRateM3h.toFixed(3),
        perdida: aud?.pressureDropMbar.toFixed(3) || "0.000",
        status: aud?.isValid ? "CUMPLE" : "FALLA"
      };
    });
  }, [segments, result]);

  const bomMaterials = useMemo(() => {
    if (!result) return [];
    return segments.map((s, i) => {
      const aud = result.sections[i];
      return { 
        code: `tub_${s.id}`,
        description: `Tubería Cobre/Acero Diám ${s.diameterMm} mm`, 
        category: "Materiales",
        quantity: s.lengthPhysicalMeters, 
        unit: 'm' 
      };
    });
  }, [segments, result]);

  const previewPDF = async () => {
    if (!result) return;
    if (segments.length === 0 || segments.some(s => s.diameterMm === 0)) {
      alert("Faltan datos críticos en los tramos (diámetros). Complete la tabla antes de generar la Memoria V3.");
      return;
    }
    try {
      const { GasMemoGenerator } = await import("@/lib/services/pdf/generators/GasMemoGenerator");
      const generator = new GasMemoGenerator();

      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: { lat: "-33.4569", lng: "-70.6483", address: "Av. Principal 1234, Santiago" },
        auditResult: result,
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL")
      };

      const doc = generator.generate(payload);
      const blob = doc.output("blob");
      window.open(URL.createObjectURL(blob), "_blank");
    } catch (err) {
      console.error("Error previsualizando PDF de Gas:", err);
    }
  };

  const generatePDF = async () => {
    if (!result) return;
    if (segments.length === 0 || segments.some(s => s.diameterMm === 0)) {
      alert("STOP & PROMPT: Faltan datos críticos en los tramos (diámetros). Complete la tabla antes de generar la Memoria V3.");
      return;
    }
    try {
      const { GasMemoGenerator } = await import("@/lib/services/pdf/generators/GasMemoGenerator");
      const generator = new GasMemoGenerator();

      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: { lat: "-33.4569", lng: "-70.6483", address: "Av. Principal 1234, Santiago" },
        auditResult: result,
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL")
      };

      generator.generate(payload);
      generator.save(`Memoria_GAS_DS66_V3_${isToolMode ? 'TOOL' : effectiveProjectId}.pdf`);
    } catch (err) {
      console.error("Error generando PDF de Gas:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-orange-400 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-orange-500" size={24} />
        Inicializando Motor DS 66 (Protocolo V3)...
      </div>
    );
  }

  const isCompliant = result?.isValid ?? true;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800">
      
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-transparent to-red-500/5 p-6 mb-8">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {!isToolMode && (
              <button
                onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-white/50 hover:bg-white border border-orange-200/50 hover:border-orange-500/50 rounded-xl text-slate-500 hover:text-orange-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
              >
                <ChevronLeft size={14} /> Volver
              </button>
            )}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center shadow-lg shadow-orange-500/10">
                  <Flame size={18} className="text-orange-500" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-orange-600/70 uppercase tracking-[0.3em]">DS N°66/2007 — Instalaciones de Gas</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                    <span className="text-[9px] text-orange-600/70 font-semibold">{projectName}</span>
                  </div>
                </div>
              </div>
              <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
                Memoria de Cálculo Gas
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Dimensionamiento de Tuberías — Método Renouard
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <select 
              value={gasType} 
              onChange={(e) => { setGasType(e.target.value as GasType); saveState(segments, e.target.value as GasType); }}
              className="bg-white border border-slate-200 text-slate-800 rounded-xl px-4 py-2 text-xs font-bold mr-2"
            >
              <option value="GLP">Gas Licuado (GLP)</option>
              <option value="GN">Gas Natural (GN)</option>
              <option value="GC">Gas de Ciudad (GC)</option>
            </select>
            <DataBridgeButton projectId={effectiveProjectId} moduleType="gas" currentData={bomMaterials} />
            
            <button
              onClick={saveToCloud}
              disabled={isSaving}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all hover:scale-[1.02]",
                syncStatus === "SUCCESS" ? "bg-green-50 border-green-200 text-green-700" : 
                syncStatus === "ERROR" ? "bg-red-50 border-red-200 text-red-700" :
                "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
            >
              {syncStatus === "SAVING" ? <Activity size={14} className="animate-spin text-orange-500" /> : 
               syncStatus === "SUCCESS" ? <CheckCircle2 size={14} className="text-green-500" /> : 
               syncStatus === "ERROR" ? <AlertTriangle size={14} className="text-red-500" /> : 
               <Database size={14} className="text-orange-500" />}
              {syncStatus === "SUCCESS" ? "Guardado" : "Guardar Nube"}
            </button>
            <button
              onClick={generatePDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-orange-500/20 bg-gradient-to-r from-orange-600 to-orange-500 text-white"
            >
              <FileDown size={14} /> Exportar PDF
            </button>
            <button
              onClick={previewPDF}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all hover:scale-[1.02]"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}
            >
              <Eye size={14} /> Preview
            </button>
            <button
              onClick={() => { if (confirm('¿Limpiar todos los tramos?')) { setSegments([buildDefaultSegment()]); saveState([buildDefaultSegment()], gasType); } }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 bg-white hover:bg-red-50 text-xs font-bold transition-all hover:scale-[1.02]"
            >
              <Trash2 size={14} /> Limpiar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <div className="lg:col-span-9 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-2 md:p-3 shadow-sm overflow-x-auto">
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-100">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Tramos (Longitud Física y Equivalente)
              </h3>
              <button onClick={addSegment} className="flex items-center gap-2 px-4 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md">
                <Plus size={12} /> Agregar Tramo
              </button>
            </div>
            
            <EnterpriseDataGrid
              columns={gridColumns}
              data={gridData}
              onChange={handleCircuitsChange}
              onDeleteRow={deleteSegment}
              emptyMessage="No hay tramos registrados."
              rowClassName={(row) => row.status === "FALLA" ? "bg-red-50" : ""}
            />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <PlanillaTecnica
          titulo="Memoria de Cálculo Gas"
          especialidad="gas"
          normativa="DS N°66"
          proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
        >
          <TablaResultados
            titulo="Resultados de Validación Normativa"
            resultados={[
              {
                descripcion: `Pérdida de Carga Total (${gasType})`,
                valorCalculado: result?.totalPressureDropMbar !== undefined ? result.totalPressureDropMbar.toFixed(3) : "Pendiente",
                unidad: "mbar",
                limiteNormativo: `≤ ${gasType === 'GN' ? '0.25' : (gasType === 'GLP' ? '0.50' : '0.50')}`,
                cumple: result !== null && result.totalPressureDropMbar <= (gasType === 'GN' ? 0.25 : 0.50),
                normativa: "DS N°66"
              },
              {
                descripcion: "Velocidad Máxima en Tubería",
                valorCalculado: result?.maxVelocityMs?.toFixed(2) ?? "Pendiente",
                unidad: "m/s",
                limiteNormativo: "≤ 20 m/s",
                cumple: result !== null && (result.maxVelocityMs ?? 0) <= 20,
                normativa: "DS N°66"
              }
            ]}
          />
          
          {result && !result.isValid && result.globalWarnings.length > 0 && (
            <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-xl">
              <h4 className="text-sm font-black text-red-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                <AlertTriangle size={16} /> Detalle Infracciones Gas
              </h4>
              {result.globalWarnings.map((w, i) => (
                <div key={i} className="mb-2 text-xs font-medium text-red-400">
                  <span className="font-bold mr-2">•</span> {w}
                </div>
              ))}
            </div>
          )}

          {/* Botones de Exportación */}
          <div className="flex flex-wrap gap-3 mt-6 no-print">
            <button
              onClick={() => exportarMemoriaPDF("Memoria-Gas-ObraPro")}
              className="flex items-center gap-2 px-6 py-2.5 bg-[#FF6B2B] hover:bg-orange-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95"
            >
              <FileDown size={14} /> Exportar PDF
            </button>
            <button
              onClick={() => {
                const props = GAS_PROPERTIES[gasType];
                const memoriaData: MemoriaExplicativa = {
                  proyecto: {
                    nombre: projectName,
                    ubicacion: "Av. Principal 1234, Santiago",
                    propietario: "Propietario del Proyecto",
                    proyectista: isToolMode ? "Usuario Local" : "Proyectista ObraPro",
                    fecha: new Date().toLocaleDateString("es-CL"),
                    revision: "Rev. 1",
                  },
                  especialidad: "gas",
                  normativaAplicable: ["DS N°66 SEC", "NCh 2485"],
                  descripcionProyecto: `Instalación de gas combustible tipo ${props.name}. Presión nominal: ${props.nominalPressureMbar} mbar. ${segments.length} tramo(s) evaluado(s).`,
                  parametrosDiseno: {
                    "Tipo de Gas": props.name,
                    "Presión Nominal": `${props.nominalPressureMbar} mbar`,
                    "Pérdida Máxima Permitida": `${props.maxLossMbar} mbar`,
                    "Número de Tramos": segments.length,
                  },
                  resultadosCalculo: [
                    {
                      descripcion: `Pérdida de Carga Total (${gasType})`,
                      valor: result ? Number(result.totalPressureDropMbar.toFixed(3)) : 0,
                      unidad: "mbar",
                      limiteNormativo: `≤ ${props.maxLossMbar}`,
                      normativa: "DS N°66",
                      cumple: result !== null && result.totalPressureDropMbar <= props.maxLossMbar
                    },
                    {
                      descripcion: "Velocidad Máxima en Tubería",
                      valor: result?.maxVelocityMs ?? 0,
                      unidad: "m/s",
                      limiteNormativo: "≤ 20 m/s",
                      normativa: "DS N°66",
                      cumple: result !== null && (result.maxVelocityMs ?? 0) <= 20
                    },
                  ],
                  conclusiones: result?.isValid
                    ? `La instalación de gas cumple con los requisitos del DS N°66 (SEC Chile). La pérdida de carga total de ${result?.totalPressureDropMbar.toFixed(3)} mbar se encuentra dentro del límite de ${props.maxLossMbar} mbar.`
                    : `Se detectaron incumplimientos en la instalación de gas. La pérdida de carga supera el límite permitido. Se requiere rediseño de tramos antes de la presentación a SEC.`,
                };
                exportarMemoriaDOCX(memoriaData, "Memoria-Gas-ObraPro");
              }}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95"
            >
              <FileDown size={14} /> Exportar Word
            </button>
          </div>
        </PlanillaTecnica>
      </div>
    </div>
  );
}
