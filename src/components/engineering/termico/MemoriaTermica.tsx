"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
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
  Eye,
  X,
  Database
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
import { BOMItemV1 } from "@/types/engineering";
import { projectService } from "@/lib/services/projectService";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";


let _termUidCtr = 0;
function uid(): string { return `term_${++_termUidCtr}`; }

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

/** Estado persistido por proyecto (Firestore vía estadoHerramientaService). */
interface TermicoProyectoEstado {
  complexes: ThermalComplex[];
  zonaClimatica: ZonaClimatica;
}

function construirEstadoInicial(): TermicoProyectoEstado {
  return { complexes: [buildDefaultComplex()], zonaClimatica: "F" };
}

export default function MemoriaTermica({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_termico_v3";
  const isToolMode = !projectId;

  const [projectName, setProjectName] = useState("PROYECTO DESCONOCIDO");
  const [isSaving, setIsSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"IDLE" | "SAVING" | "SUCCESS" | "ERROR">("IDLE");

  // ── Persistencia — Firestore vía estadoHerramientaService ──────────────────
  const { estado, setEstado, cargando, version } = useEstadoHerramienta<TermicoProyectoEstado>(
    projectId ?? null,
    "termico-proyecto",
    construirEstadoInicial()
  );
  const { complexes, zonaClimatica } = estado;

  const setComplexes = useCallback(
    (cs: ThermalComplex[]) => setEstado(prev => ({ ...prev, complexes: cs })),
    [setEstado]
  );
  const setZonaClimatica = useCallback(
    (z: ZonaClimatica) => setEstado(prev => ({ ...prev, zonaClimatica: z })),
    [setEstado]
  );
  /** Actualización inmutable de un complejo por índice. */
  const actualizarComplejo = useCallback(
    (idx: number, cambios: Partial<ThermalComplex>) =>
      setEstado(prev => ({
        ...prev,
        complexes: prev.complexes.map((c, i) => (i === idx ? { ...c, ...cambios } : c)),
      })),
    [setEstado]
  );

  // Migración única: datos legados de localStorage (project_data_*) → Firestore.
  // Solo si Firestore aún no tiene estado para esta herramienta (version === 0).
  const migracionLista = useRef(false);
  useEffect(() => {
    if (cargando || migracionLista.current) return;
    migracionLista.current = true;
    if (version !== 0) return;
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      const legado = raw ? JSON.parse(raw)?.termico_v3 : null;
      if (legado && Array.isArray(legado.complexes) && legado.complexes.length > 0) {
        setEstado(
          { complexes: legado.complexes, zonaClimatica: legado.zonaClimatica || "F" },
          "Migración de datos legados (localStorage)"
        );
      }
    } catch { /* dato legado ilegible — se ignora */ }
  }, [cargando, version, effectiveProjectId, setEstado]);

  // Nombre del proyecto + registro de la especialidad — Firestore (capa servicio).
  useEffect(() => {
    if (isToolMode) return;
    let cancelado = false;
    projectService.getProjectDetails(effectiveProjectId).then(p => {
      if (cancelado || !p) return;
      const data = p as { nombre?: string; especialidades?: string[] };
      setProjectName(data.nombre || "PROYECTO DESCONOCIDO");
      const specs = Array.isArray(data.especialidades) ? data.especialidades : [];
      if (!specs.includes("Térmico")) {
        projectService
          .saveProjectDetails(effectiveProjectId, { especialidades: [...specs, "Térmico"] })
          .catch(() => { /* no crítico */ });
      }
    });
    return () => { cancelado = true; };
  }, [isToolMode, effectiveProjectId]);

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
    setComplexes([...complexes, buildDefaultComplex()]);
  };

  const deleteComplex = (idx: number) => {
    if (complexes.length <= 1) return;
    setComplexes(complexes.filter((_, i) => i !== idx));
  };

  const addLayer = (complexIndex: number) => {
    const nueva: MaterialLayer = {
      id: uid(),
      name: "Nueva Capa",
      thicknessMeters: 0.05,
      conductivityLambda: 0.035
    };
    actualizarComplejo(complexIndex, {
      layers: [...complexes[complexIndex].layers, nueva],
    });
  };

  const updateLayer = (complexIndex: number, layerIndex: number, field: keyof MaterialLayer, value: string | number) => {
    actualizarComplejo(complexIndex, {
      layers: complexes[complexIndex].layers.map((l, i) =>
        i === layerIndex ? { ...l, [field]: value } : l
      ),
    });
  };

  const deleteLayer = (complexIndex: number, layerIndex: number) => {
    actualizarComplejo(complexIndex, {
      layers: complexes[complexIndex].layers.filter((_, i) => i !== layerIndex),
    });
  };

  const bomMaterials = useMemo(() => {
    if (!result) return [];
    const materials: BOMItemV1[] = [];
    complexes.forEach((c, cIdx) => {
      c.layers.forEach((l, lIdx) => {
        if (l.conductivityLambda < 0.1) {
          materials.push({
            code: `TER-${String(cIdx + 1).padStart(2, '0')}${String(lIdx + 1).padStart(2, '0')}`,
            description: `Aislante: ${l.name} (e=${l.thicknessMeters}m)`,
            category: "Aislación Térmica",
            quantity: 1,
            unit: 'm²',
          });
        }
      });
    });
    return materials;
  }, [complexes, result]);

  const previewPDF = async () => {
    if (!result || complexes.length === 0) {
      alert("Faltan complejos estructurales a evaluar.");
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
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL")
      };
      const doc = generator.generate(payload);
      if (doc && doc.output) {
        const blob = doc.output("blob");
        window.open(URL.createObjectURL(blob), "_blank");
      }
    } catch (err) {
      console.error("Error previsualizando PDF Térmico:", err);
    }
  };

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
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL")
      };

      generator.generate(payload);
      generator.save(`Memoria_TERMICA_OGUC_V3_${isToolMode ? 'TOOL' : effectiveProjectId}.pdf`);
    } catch (err) {
      console.error("Error generando PDF Térmico:", err);
    }
  };

  if (cargando) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-red-400 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-red-500" size={24} />
        Inicializando Motor Térmico (Protocolo V3)...
      </div>
    );
  }

  const isCompliant = result?.isValid ?? true;
  const limites = ZONAS_CLIMATICAS_OGUC[zonaClimatica];

  return (
    <div className="min-h-screen bg-base p-4 md:p-8 pb-24 text-primary">
      
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/10 via-transparent to-orange-500/5 p-6 mb-8">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-red-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {!isToolMode && (
              <button
                onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-surface/50 hover:bg-surface border border-red-200/50 hover:border-red-500/50 rounded-xl text-muted hover:text-red-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-card"
              >
                <ChevronLeft size={14} /> Volver
              </button>
            )}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center shadow-lg shadow-red-500/10">
                  <Thermometer size={18} className="text-red-500" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-red-600/70 uppercase tracking-[0.3em]">Protocolo V3 — Motor Térmico OGUC</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[9px] text-red-600/70 font-semibold">{projectName}</span>
                  </div>
                </div>
              </div>
              <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
                Memoria de Cálculo Térmica
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Evaluación de Transmitancia y Condensación
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <select 
              value={zonaClimatica} 
              onChange={(e) => setZonaClimatica(e.target.value as ZonaClimatica)}
              className="bg-surface border border-default text-primary rounded-xl px-4 py-2 text-xs font-bold mr-2"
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
                "flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all hover:scale-[1.02]",
                syncStatus === "SUCCESS" ? "bg-green-50 border-green-200 text-green-700" : 
                syncStatus === "ERROR" ? "bg-red-50 border-red-200 text-red-700" :
                "bg-surface border-default text-primary hover:bg-base"
              )}
            >
              {syncStatus === "SAVING" ? <Activity size={14} className="animate-spin text-red-500" /> : 
               syncStatus === "SUCCESS" ? <CheckCircle2 size={14} className="text-green-500" /> : 
               syncStatus === "ERROR" ? <AlertTriangle size={14} className="text-red-500" /> : 
               <Database size={14} className="text-red-500" />}
              {syncStatus === "SUCCESS" ? "Guardado" : "Guardar Nube"}
            </button>
            <button
              onClick={generatePDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-red-500/20 bg-gradient-to-r from-red-600 to-red-500 text-white"
            >
              <FileDown size={14} /> Exportar PDF
            </button>
            <button
              onClick={() => {
                if (!result) return;
                const memoriaData: MemoriaExplicativa = {
                  proyecto: {
                    nombre: projectName,
                    ubicacion: "Ubicación del Proyecto",
                    propietario: "Propietario del Proyecto",
                    proyectista: isToolMode ? "Usuario Local" : "Proyectista ObraPro",
                    fecha: new Date().toLocaleDateString("es-CL"),
                    revision: "Rev. 1",
                  },
                  especialidad: "termico",
                  normativaAplicable: ["Art. 4.1.10 OGUC", "NCh 853"],
                  descripcionProyecto: `Cálculo térmico con ${complexes.length} complejo(s) estructural(es) en Zona Climática ${zonaClimatica}.`,
                  parametrosDiseno: {
                    "Zona Climática": zonaClimatica,
                    "Complejos Evaluados": complexes.length.toString(),
                  },
                  resultadosCalculo: result.complexResults.map(cr => ({
                    descripcion: `Transmitancia ${complexes.find(c => c.id === cr.id)?.name || 'Complejo'} (${cr.type})`,
                    valor: Number(cr.uValue.toFixed(3)),
                    unidad: "W/m²K",
                    limiteNormativo: `≤ ${limites[cr.type].toFixed(2)} W/m²K`,
                    normativa: "NCh 853",
                    cumple: cr.isValid,
                  })),
                  conclusiones: result.complexResults.every(cr => cr.isValid)
                    ? `Todos los complejos cumplen NCh 853 para Zona Climática ${zonaClimatica}.`
                    : `Existen complejos que no cumplen NCh 853 para Zona Climática ${zonaClimatica}. Revisar transmitancias.`,
                };
                exportarMemoriaDOCX(memoriaData, `Memoria-Termico-NCh853-${isToolMode ? "TOOL" : projectId}`);
              }}
              disabled
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-default bg-elevated text-muted text-xs font-semibold cursor-not-allowed"
            >
              <FileDown size={14} /> Exportar Word
            </button>
            <button
              onClick={previewPDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-amber-500/20 bg-gradient-to-r from-amber-600 to-amber-500 text-white"
            >
              <Eye size={14} /> Previsualizar PDF
            </button>
            <button disabled className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-default bg-elevated text-muted text-xs font-semibold cursor-not-allowed">
              <FileDown size={14} /> Exportar Word
            </button>
            {!isToolMode && (
              <button
                onClick={() => router.push(`/dashboard/proyectos/${projectId}/herramientas/apu`)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all hover:opacity-80"
                style={{ borderColor: "#2D6BE4", color: "#2D6BE4", background: "var(--bg-elevated)" }}
                title="Ir al APU para costear aislantes"
              >
                <Activity size={14} /> → APU
              </button>
            )}
            <button
              onClick={() => { if (confirm('¿Limpiar todos los complejos?')) { setEstado(construirEstadoInicial(), "Limpieza de complejos"); } }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 bg-surface hover:bg-red-50 text-xs font-bold transition-all hover:scale-[1.02]"
            >
              <Trash2 size={14} /> Limpiar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <div className="lg:col-span-8 space-y-6">
          {complexes.map((complex, cIdx) => {
            const compResult = result?.complexResults.find(r => r.id === complex.id);
            const limit = limites[complex.type];
            return (
              <div key={complex.id} className="bg-surface border border-default rounded-xl p-4 shadow-card overflow-x-auto">
                <div className="flex items-center justify-between mb-4 border-b border-subtle pb-4">
                  <div className="flex items-center gap-4">
                    <input 
                      type="text" 
                      value={complex.name} 
                      onChange={e => actualizarComplejo(cIdx, { name: e.target.value })}
                      className="bg-transparent text-sm font-black uppercase tracking-wide focus:outline-none border-b border-transparent focus:border-green-500 text-primary"
                    />
                    <select
                      value={complex.type}
                      onChange={e => actualizarComplejo(cIdx, { type: e.target.value as ThermalComplex['type'] })}
                      className="bg-surface border border-default text-primary text-xs px-2 py-1 rounded"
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

                <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-muted uppercase tracking-widest mb-2 px-2">
                  <div className="col-span-5">Material (Capa)</div>
                  <div className="col-span-3">Espesor e (m)</div>
                  <div className="col-span-3">Conductividad λ</div>
                  <div className="col-span-1"></div>
                </div>

                {complex.layers.map((layer, lIdx) => (
                  <div key={layer.id} className="grid grid-cols-12 gap-2 mb-2 px-2 items-center">
                    <div className="col-span-5">
                      <input type="text" value={layer.name} onChange={e => updateLayer(cIdx, lIdx, "name", e.target.value)} className="w-full bg-base border border-default rounded px-2 py-1 text-xs" />
                    </div>
                    <div className="col-span-3">
                      <input type="number" step="0.001" value={layer.thicknessMeters} onChange={e => updateLayer(cIdx, lIdx, "thicknessMeters", Number(e.target.value))} className="w-full bg-base border border-default rounded px-2 py-1 text-xs" />
                    </div>
                    <div className="col-span-3">
                      <input type="number" step="0.001" value={layer.conductivityLambda} onChange={e => updateLayer(cIdx, lIdx, "conductivityLambda", Number(e.target.value))} className="w-full bg-base border border-default rounded px-2 py-1 text-xs" />
                    </div>
                    <div className="col-span-1 text-right">
                      <button onClick={() => deleteLayer(cIdx, lIdx)} className="text-red-400 hover:text-red-600"><Trash2 size={14}/></button>
                    </div>
                  </div>
                ))}

                <div className="mt-4 pt-4 border-t border-subtle flex items-center justify-between px-2">
                  <div className="flex gap-4">
                    <div>
                      <span className="text-[10px] text-muted">Rsi:</span>
                      <input type="number" step="0.01" value={complex.rsi} onChange={e => actualizarComplejo(cIdx, { rsi: Number(e.target.value) })} className="w-16 ml-1 bg-transparent border-b border-strong text-xs text-primary text-center" />
                    </div>
                    <div>
                      <span className="text-[10px] text-muted">Rse:</span>
                      <input type="number" step="0.01" value={complex.rse} onChange={e => actualizarComplejo(cIdx, { rse: Number(e.target.value) })} className="w-16 ml-1 bg-transparent border-b border-strong text-xs text-primary text-center" />
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-[9px] text-muted uppercase tracking-widest">Transmitancia U (Calc)</p>
                      <p className="text-sm font-black text-primary">{compResult?.uValue.toFixed(2)} W/m²K</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] text-muted uppercase tracking-widest">Límite Zona {zonaClimatica}</p>
                      <p className="text-sm font-black text-muted">{limit.toFixed(2)} W/m²K</p>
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

          <button onClick={addComplex} className="w-full py-4 border-2 border-dashed border-default rounded-xl text-muted hover:text-green-600 hover:border-green-300 transition-colors font-bold text-xs uppercase flex items-center justify-center gap-2">
            <Plus size={16} /> Añadir Complejo Estructural
          </button>
        </div>
      </div>

      {/* PLANILLA TÉCNICA NORMATIVA */}
      {result && (
        <div className="mt-8">
          <PlanillaTecnica
            titulo="Memoria de Cálculo Térmico"
            especialidad="termico"
            normativa="Art. 4.1.10 OGUC"
            proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
          >
            <TablaResultados
              titulo="Resultados de Validación Normativa"
              resultados={result.complexResults.map(cr => ({
                descripcion: `Transmitancia U — ${complexes.find(c => c.id === cr.id)?.name || 'Complejo'}`,
                valorCalculado: cr.uValue.toFixed(3),
                unidad: "W/m²K",
                limiteNormativo: `≤ ${limites[cr.type].toFixed(2)}`,
                cumple: cr.isValid,
                normativa: "OGUC"
              }))}
            />
          </PlanillaTecnica>
        </div>
      )}
    </div>
  );
}
