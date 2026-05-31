"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Thermometer,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  Activity,
  FileDown,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ThermalEngine,
  ThermalComplex,
  ZonaClimatica,
  ZONAS_CLIMATICAS_OGUC,
  MaterialLayer
} from "@/lib/engines/thermal";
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
import { Database } from "lucide-react";

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

function buildDefaultComplex(): ThermalComplex {
  return {
    id: uid(),
    name: "Muro Perimetral Principal",
    type: "muro",
    rsi: 0.12,
    rse: 0.05,
    layers: [
      { id: uid(), name: "Estuco Exterior", thicknessMeters: 0.02, conductivityLambda: 1.4 },
      { id: uid(), name: "Hormigón Armado", thicknessMeters: 0.15, conductivityLambda: 1.63 },
      { id: uid(), name: "EPS Alta Densidad", thicknessMeters: 0.05, conductivityLambda: 0.035 },
      { id: uid(), name: "Volcanita", thicknessMeters: 0.015, conductivityLambda: 0.24 },
    ]
  };
}

export default function MemoriaTermica({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_termico_v3";
  const isToolMode = !projectId;

  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("PROYECTO DESCONOCIDO");
  const [zonaClimatica, setZonaClimatica] = useState<ZonaClimatica>("F");
  const [complexes, setComplexes] = useState<ThermalComplex[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"IDLE" | "SAVING" | "SUCCESS" | "ERROR">("IDLE");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!isToolMode) {
          setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
          const currentSpecs = Array.isArray(parsed.especialidades) ? parsed.especialidades : [];
          if (!currentSpecs.includes("Térmico")) {
            parsed.especialidades = [...currentSpecs, "Térmico"];
            localStorage.setItem(`project_data_${effectiveProjectId}`, JSON.stringify(parsed));
          }
        }
        if (parsed.termico_v3 && Array.isArray(parsed.termico_v3.complexes)) {
          setComplexes(parsed.termico_v3.complexes);
          setZonaClimatica(parsed.termico_v3.zonaClimatica || "F");
        } else {
          setComplexes([buildDefaultComplex()]);
        }
      } else {
        setComplexes([buildDefaultComplex()]);
      }
    } catch (err) {
      console.error("Error loading thermal data:", err);
    } finally {
      setLoading(false);
    }
  }, [effectiveProjectId, isToolMode]);

  const saveState = (updatedComplexes: ThermalComplex[], zona: ZonaClimatica) => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.termico_v3 = { complexes: updatedComplexes, zonaClimatica: zona };
      localStorage.setItem(`project_data_${effectiveProjectId}`, JSON.stringify(parsed));
      setSyncStatus("IDLE"); // Reset sync status when local changes occur
    } catch (err) {
      console.error("Error saving thermal data:", err);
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
      await projectService.saveThermalData(effectiveProjectId, { complexes, zonaClimatica });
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
    if (complexes.length === 0) return null;
    return ThermalEngine.auditProject(complexes, zonaClimatica);
  }, [complexes, zonaClimatica]);

  const addComplex = () => {
    const newComplexes = [...complexes, buildDefaultComplex()];
    setComplexes(newComplexes);
    saveState(newComplexes, zonaClimatica);
  };

  const deleteComplex = (idx: number) => {
    const newComplexes = complexes.filter((_, i) => i !== idx);
    setComplexes(newComplexes);
    saveState(newComplexes, zonaClimatica);
  };

  const addLayer = (complexIndex: number) => {
    const newComplexes = [...complexes];
    newComplexes[complexIndex].layers.push({
      id: uid(),
      name: "Nueva Capa",
      thicknessMeters: 0.05,
      conductivityLambda: 0.035
    });
    setComplexes(newComplexes);
    saveState(newComplexes, zonaClimatica);
  };

  const updateLayer = (complexIndex: number, layerIndex: number, field: keyof MaterialLayer, value: any) => {
    const newComplexes = [...complexes];
    newComplexes[complexIndex].layers[layerIndex] = {
      ...newComplexes[complexIndex].layers[layerIndex],
      [field]: value
    };
    setComplexes(newComplexes);
    saveState(newComplexes, zonaClimatica);
  };

  const deleteLayer = (complexIndex: number, layerIndex: number) => {
    const newComplexes = [...complexes];
    newComplexes[complexIndex].layers.splice(layerIndex, 1);
    setComplexes(newComplexes);
    saveState(newComplexes, zonaClimatica);
  };

  const bomMaterials = useMemo(() => {
    if (!result) return [];
    const materials: any[] = [];
    complexes.forEach(c => {
      c.layers.forEach(l => {
        if (l.conductivityLambda < 0.1) {
          materials.push({ material: `Aislante: ${l.name} (e=${l.thicknessMeters}m)`, cantidad: 1, unidad: 'm²' });
        }
      });
    });
    return materials;
  }, [complexes, result]);

  const generatePDF = async () => {
    if (!result) return;
    if (complexes.length === 0) {
      alert("STOP & PROMPT: Faltan complejos estructurales a evaluar. Complete la información antes de generar la Memoria V3.");
      return;
    }
    try {
      const { TermicoMemoGenerator } = await import("@/lib/services/pdf/generators/TermicoMemoGenerator");
      const generator = new TermicoMemoGenerator();

      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: { lat: "-33.4569", lng: "-70.6483", address: "Av. Principal 1234, Santiago" },
        auditResult: result,
        bomData: bomMaterials.map((m: any, idx: number) => ({
          code: `TER-${String(idx + 1).padStart(3, '0')}`,
          description: m.material,
          category: "Materiales",
          quantity: m.cantidad,
          unit: m.unidad
        })),
        date: new Date().toLocaleDateString("es-CL")
      };

      generator.generate(payload);
      generator.save(`Memoria_TERMICA_OGUC_V3_${isToolMode ? 'TOOL' : effectiveProjectId}.pdf`);
    } catch (err) {
      console.error("Error generando PDF Térmico:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-green-400 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-green-500" size={24} />
        Inicializando Motor Térmico (Protocolo V3)...
      </div>
    );
  }

  const isCompliant = result?.isValid ?? true;
  const limites = ZONAS_CLIMATICAS_OGUC[zonaClimatica];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 md:p-8 pb-24 text-slate-800 dark:text-slate-200">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          {!isToolMode && (
            <button
              onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-md border border-white/10 dark:border-slate-800 rounded-xl text-slate-500 hover:text-green-500 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
            >
              <ChevronLeft size={14} /> Volver
            </button>
          )}
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 uppercase tracking-tighter flex items-center gap-2">
              <Thermometer className="text-green-500 fill-green-500/20" size={24} />
              Motor Térmico / EE
            </h1>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              {projectName} // Protocolo V3 
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select 
            value={zonaClimatica} 
            onChange={(e) => { setZonaClimatica(e.target.value as ZonaClimatica); saveState(complexes, e.target.value as ZonaClimatica); }}
            className="bg-slate-800 text-white rounded-xl px-4 py-2 text-xs font-bold"
          >
            {Object.keys(ZONAS_CLIMATICAS_OGUC).map(z => (
              <option key={z} value={z}>Zona Climática {z}</option>
            ))}
          </select>
          <DataBridgeButton projectId={effectiveProjectId} moduleType="termico" currentData={bomMaterials} />
          
          <button
            onClick={saveToCloud}
            disabled={isSaving}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              syncStatus === "SUCCESS" ? "bg-green-500 text-white" : 
              syncStatus === "ERROR" ? "bg-red-500 text-white" :
              "bg-slate-800 text-white hover:bg-slate-700 active:scale-95"
            )}
          >
            {syncStatus === "SAVING" ? <Activity size={14} className="animate-spin" /> : 
             syncStatus === "SUCCESS" ? <CheckCircle2 size={14} /> : 
             syncStatus === "ERROR" ? <AlertTriangle size={14} /> : 
             <Database size={14} />}
            {syncStatus === "SUCCESS" ? "Guardado" : "Guardar Nube"}
          </button>

          <button
            onClick={generatePDF}
            className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95"
          >
            <FileDown size={14} /> Exportar Memoria V3 (PDF)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <div className="lg:col-span-8 space-y-6">
          {complexes.map((complex, cIdx) => {
            const compResult = result?.complexResults.find(r => r.id === complex.id);
            const limit = limites[complex.type];
            return (
              <div key={complex.id} className="bg-white/5 backdrop-blur-md border border-white/10 rounded-xl p-4 shadow-sm overflow-x-auto">
                <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-4">
                    <input 
                      type="text" 
                      value={complex.name} 
                      onChange={e => {
                        const newC = [...complexes];
                        newC[cIdx].name = e.target.value;
                        setComplexes(newC);
                        saveState(newC, zonaClimatica);
                      }}
                      className="bg-transparent text-sm font-black uppercase tracking-wide focus:outline-none border-b border-transparent focus:border-green-500"
                    />
                    <select
                      value={complex.type}
                      onChange={e => {
                        const newC = [...complexes];
                        newC[cIdx].type = e.target.value as any;
                        setComplexes(newC);
                        saveState(newC, zonaClimatica);
                      }}
                      className="bg-slate-800 text-white text-xs px-2 py-1 rounded"
                    >
                      <option value="muro">Muro</option>
                      <option value="techo">Techumbre</option>
                      <option value="pisoVentilado">Piso Ventilado</option>
                      <option value="puertasOpacas">Puertas Opacas</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => addLayer(cIdx)} className="px-3 py-1 bg-green-600/20 text-green-500 hover:bg-green-600/40 rounded text-[9px] font-bold uppercase">
                      + Capa
                    </button>
                    <button onClick={() => deleteComplex(cIdx)} className="p-1 text-red-500 hover:bg-red-500/20 rounded">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 px-2">
                  <div className="col-span-5">Material (Capa)</div>
                  <div className="col-span-3">Espesor e (m)</div>
                  <div className="col-span-3">Conductividad λ</div>
                  <div className="col-span-1"></div>
                </div>

                {complex.layers.map((layer, lIdx) => (
                  <div key={layer.id} className="grid grid-cols-12 gap-2 mb-2 px-2 items-center">
                    <div className="col-span-5">
                      <input type="text" value={layer.name} onChange={e => updateLayer(cIdx, lIdx, "name", e.target.value)} className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs" />
                    </div>
                    <div className="col-span-3">
                      <input type="number" step="0.001" value={layer.thicknessMeters} onChange={e => updateLayer(cIdx, lIdx, "thicknessMeters", Number(e.target.value))} className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs" />
                    </div>
                    <div className="col-span-3">
                      <input type="number" step="0.001" value={layer.conductivityLambda} onChange={e => updateLayer(cIdx, lIdx, "conductivityLambda", Number(e.target.value))} className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-xs" />
                    </div>
                    <div className="col-span-1 text-right">
                      <button onClick={() => deleteLayer(cIdx, lIdx)} className="text-red-400 hover:text-red-600"><Trash2 size={14}/></button>
                    </div>
                  </div>
                ))}

                <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between px-2">
                  <div className="flex gap-4">
                    <div>
                      <span className="text-[10px] text-slate-400">Rsi:</span>
                      <input type="number" step="0.01" value={complex.rsi} onChange={e => {
                        const newC = [...complexes]; newC[cIdx].rsi = Number(e.target.value); setComplexes(newC); saveState(newC, zonaClimatica);
                      }} className="w-16 ml-1 bg-transparent border-b border-slate-600 text-xs text-white text-center" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Rse:</span>
                      <input type="number" step="0.01" value={complex.rse} onChange={e => {
                        const newC = [...complexes]; newC[cIdx].rse = Number(e.target.value); setComplexes(newC); saveState(newC, zonaClimatica);
                      }} className="w-16 ml-1 bg-transparent border-b border-slate-600 text-xs text-white text-center" />
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest">Transmitancia U (Calc)</p>
                      <p className="text-sm font-black text-white">{compResult?.uValue.toFixed(2)} W/m²K</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest">Límite Zona {zonaClimatica}</p>
                      <p className="text-sm font-black text-slate-300">{limit.toFixed(2)} W/m²K</p>
                    </div>
                    <div>
                      {compResult?.isValid ? 
                        <div className="px-2 py-1 bg-green-500/20 text-green-500 text-[10px] font-bold rounded">CUMPLE</div> :
                        <div className="px-2 py-1 bg-red-500/20 text-red-500 text-[10px] font-bold rounded animate-pulse">FALLA</div>
                      }
                    </div>
                  </div>
                </div>

              </div>
            );
          })}

          <button onClick={addComplex} className="w-full py-4 border-2 border-dashed border-white/20 rounded-xl text-slate-400 hover:text-white hover:border-white/40 transition-colors font-bold text-xs uppercase flex items-center justify-center gap-2">
            <Plus size={16} /> Añadir Complejo Estructural
          </button>
        </div>

        </div>

      <div className="mt-8">
        <PlanillaTecnica
          titulo="Memoria de Cálculo Térmico"
          especialidad="termico"
          normativa="Res. Exenta N°1802 — MINVU / NCh853"
          proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
        >
          <TablaResultados
            titulo="Resultados de Validación Normativa"
            resultados={[
              {
                descripcion: "Transmitancia Muros (U)",
                valorCalculado: result?.complexResults.filter(c => c.type === 'muro').length ? Math.max(...result.complexResults.filter(c => c.type === 'muro').map(c => c.uValue)).toFixed(2) : "Pendiente",
                unidad: "W/m²K",
                limiteNormativo: `≤ ${limites.muro.toFixed(2)}`,
                cumple: result !== null && result.complexResults.filter(c => c.type === 'muro').every(c => c.isValid),
                normativa: "Res. N°1802"
              },
              {
                descripcion: "Transmitancia Techumbre (U)",
                valorCalculado: result?.complexResults.filter(c => c.type === 'techo').length ? Math.max(...result.complexResults.filter(c => c.type === 'techo').map(c => c.uValue)).toFixed(2) : "Pendiente",
                unidad: "W/m²K",
                limiteNormativo: `≤ ${limites.techo.toFixed(2)}`,
                cumple: result !== null && result.complexResults.filter(c => c.type === 'techo').every(c => c.isValid),
                normativa: "Res. N°1802"
              },
              {
                descripcion: "Zona Climática Declarada",
                valorCalculado: zonaClimatica,
                unidad: "-",
                limiteNormativo: "Informativo",
                cumple: true,
                normativa: "OGUC 4.1.10"
              }
            ]}
          />

          {result && !result.isValid && result.globalWarnings.length > 0 && (
            <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-lg">
              <h4 className="text-sm font-bold text-red-800 uppercase mb-2">Detalle Infracciones Térmicas</h4>
              {result.globalWarnings.map((w, i) => (
                <div key={i} className="mb-2 text-sm text-red-700">
                  <span className="font-semibold">•</span> {w}
                </div>
              ))}
            </div>
          )}

          {/* Botones de Exportación */}
          <div className="flex gap-3 mt-6 no-print">
            <button
              onClick={() => exportarMemoriaPDF("Memoria-Termico-EstudiosMVP")}
              className="px-4 py-2 text-sm font-semibold text-white rounded"
              style={{ backgroundColor: "#1B365D" }}
            >
              Exportar PDF
            </button>
            <button
              onClick={() => {
                const memoriaData: MemoriaExplicativa = {
                  proyecto: {
                    nombre: projectName,
                    ubicacion: "Av. Principal 1234, Santiago",
                    propietario: "Propietario del Proyecto",
                    proyectista: isToolMode ? "Usuario Local" : "Proyectista ObraPro",
                    fecha: new Date().toLocaleDateString("es-CL"),
                    revision: "Rev. 1",
                  },
                  especialidad: "termico",
                  normativaAplicable: ["Res. Exenta N°1802 MINVU", "NCh853", "OGUC 4.1.10"],
                  descripcionProyecto: `Cálculo térmico de complejos estructurales. Zona Climática ${zonaClimatica}. ${complexes.length} complejo(s) evaluado(s).`,
                  parametrosDiseno: {
                    "Zona Climática": zonaClimatica,
                    "Número de Complejos": complexes.length,
                    "Estado Global": result?.isValid ? "CUMPLE" : "NO CUMPLE",
                  },
                  resultadosCalculo: [
                    {
                      descripcion: "Transmitancia Muros (U máx)",
                      valor: result?.complexResults.filter(c => c.type === 'muro').length ? Number(Math.max(...result.complexResults.filter(c => c.type === 'muro').map(c => c.uValue)).toFixed(2)) : 0,
                      unidad: "W/m²K",
                      limiteNormativo: `≤ ${limites.muro.toFixed(2)}`,
                      normativa: "Res. N°1802",
                      cumple: result !== null && result.complexResults.filter(c => c.type === 'muro').every(c => c.isValid)
                    },
                    {
                      descripcion: "Transmitancia Techumbre (U máx)",
                      valor: result?.complexResults.filter(c => c.type === 'techo').length ? Number(Math.max(...result.complexResults.filter(c => c.type === 'techo').map(c => c.uValue)).toFixed(2)) : 0,
                      unidad: "W/m²K",
                      limiteNormativo: `≤ ${limites.techo.toFixed(2)}`,
                      normativa: "Res. N°1802",
                      cumple: result !== null && result.complexResults.filter(c => c.type === 'techo').every(c => c.isValid)
                    },
                    {
                      descripcion: "Zona Climática Declarada",
                      valor: zonaClimatica,
                      unidad: "-",
                      limiteNormativo: "Informativo",
                      normativa: "OGUC 4.1.10",
                      cumple: true
                    },
                  ],
                  conclusiones: result?.isValid
                    ? `Los complejos estructurales del proyecto cumplen con los límites de transmitancia térmica exigidos por la Res. Exenta N°1802 del MINVU para la Zona Climática ${zonaClimatica}.`
                    : `Se detectaron incumplimientos térmicos en uno o más complejos. Se requiere aumentar el aislamiento térmico antes de la presentación al SERVIU/DOM.`,
                };
                exportarMemoriaDOCX(memoriaData, "Memoria-Termico-EstudiosMVP");
              }}
              className="px-4 py-2 text-sm font-semibold text-white rounded"
              style={{ backgroundColor: "#2E7D52" }}
            >
              Exportar Word
            </button>
          </div>
        </PlanillaTecnica>
      </div>
    </div>
  );
}
