"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Droplets, Plus, CheckCircle2, AlertTriangle, Info, ChevronLeft, Activity, FileDown, Layout, Eye, X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// Engines
import { SanitaryEngine, SanitarySegment, SanitaryNetworkType, NetworkAuditResult, SANITARY_ARTIFACTS } from "@/lib/engines/sanitary";
import { SewerEngine, CamaraSewer, CamaraSewerResult, SewerTramo, SewerTramoResult } from "@/lib/engines/sewer";

// Data
import { dotacionesDiarias } from "@/lib/data/sanitaryData";
import { FittingCount, calculateTotalEquivalentLength, fittingsToBOMItems } from "@/lib/data/equivalentLengthData";

// UI Components
import { StatusBadge } from "@/components/kernel/BaseElements";
import EnterpriseDataGrid, { DataGridColumn } from "@/components/ui/EnterpriseDataGrid";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { cn } from "@/lib/utils";
import { BOMItemV1 } from "@/types/engineering";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados, FilaResultado } from "@/components/ui/TablaResultados";
import { exportarMemoriaPDF } from "@/lib/export/exportPDF";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { MemoriaExplicativa } from "@/lib/memoria-template";

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

function buildDefaultSegment(): SanitarySegment {
  return { id: uid(), tramo: "T-01", artefactoId: "wc", cantidad: 1, longitudCm: 200, material: "PVC" };
}

function buildDefaultCamara(): CamaraSewer {
  return { id: uid(), nombre: "CI-1", longitudM: 10, pendientePercent: 3, cotaTerreno: 100, diametroMm: 110 };
}

function buildDefaultSewerTramo(): SewerTramo {
  return { id: uid(), nudoOrigen: "CI-1", nudoDestino: "CI-2", longitudM: 10, pendientePercent: 3, diametroMm: 110, uehAcumuladas: 10, cotaTerrenoOrigen: 100, cotaTerrenoDestino: 99 };
}

export default function MemoriaSanitaria({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_sanitary_v2";
  const isToolMode = !projectId;

  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("SALA DE INGENIERÍA SANITARIA");
  const [showPreview, setShowPreview] = useState(false);

  // ── TARGET 01: DESIGN PARAMS ──
  const [designParams, setDesignParams] = useState({
    tipoEdificacion: "Vivienda Unifamiliar",
    personas: 4,
    dotacion: 150
  });

  const [activeNetwork, setActiveNetwork] = useState<SanitaryNetworkType>("AGUA_FRIA");
  const [networks, setNetworks] = useState<Record<SanitaryNetworkType, SanitarySegment[]>>({
    AGUA_FRIA: [], AGUA_CALIENTE: [], ALCANTARILLADO: [] // ALCANTARILLADO kept for legacy compat if needed, but we use specialized state below
  });

  // Equivalent length fittings map for AP/AC
  const [fittingsMap, setFittingsMap] = useState<Record<string, FittingCount>>({});

  // ── TARGET 03: SEWER STATE ──
  const [sewerCamaras, setSewerCamaras] = useState<CamaraSewer[]>([]);
  const [sewerTramos, setSewerTramos] = useState<SewerTramo[]>([]);
  const [sewerCotaInicial, setSewerCotaInicial] = useState<number>(98.50);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!isToolMode) {
          setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
        }

        if (parsed.sanitario_v2) {
          if (parsed.sanitario_v2.networks) setNetworks(parsed.sanitario_v2.networks);
          if (parsed.sanitario_v2.fittingsMap) setFittingsMap(parsed.sanitario_v2.fittingsMap);
          if (parsed.sanitario_v2.sewerCamaras) setSewerCamaras(parsed.sanitario_v2.sewerCamaras);
          if (parsed.sanitario_v2.sewerTramos) setSewerTramos(parsed.sanitario_v2.sewerTramos);
          if (parsed.sanitario_v2.designParams) setDesignParams(parsed.sanitario_v2.designParams);
          if (parsed.sanitario_v2.sewerCotaInicial) setSewerCotaInicial(parsed.sanitario_v2.sewerCotaInicial);
        } else {
          initDefaults();
        }
      } else {
        initDefaults();
      }
    } catch (err) {
      console.error("Error loading sanitary data:", err);
      initDefaults();
    } finally {
      setLoading(false);
    }
  }, [effectiveProjectId, isToolMode]);

  const initDefaults = () => {
    setNetworks({
      AGUA_FRIA: [buildDefaultSegment(), buildDefaultSegment()],
      AGUA_CALIENTE: [],
      ALCANTARILLADO: []
    });
    setSewerCamaras([buildDefaultCamara()]);
    setSewerTramos([buildDefaultSewerTramo()]);
  };

  const saveState = () => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.sanitario_v2 = {
        networks,
        fittingsMap,
        sewerCamaras,
        sewerTramos,
        designParams,
        sewerCotaInicial
      };
      localStorage.setItem(`project_data_${effectiveProjectId}`, JSON.stringify(parsed));
    } catch (err) {
      console.error("Error saving sanitary data:", err);
    }
  };

  // Auto-save on major changes
  useEffect(() => {
    if (!loading) saveState();
  }, [networks, fittingsMap, sewerCamaras, sewerTramos, designParams, sewerCotaInicial, loading]);

  // ── DESIGN PARAMS HANDLERS ──
  const handleEdificacionChange = (tipo: string) => {
    const found = dotacionesDiarias.find(d => d.recinto === tipo);
    if (found) {
      setDesignParams(prev => ({ ...prev, tipoEdificacion: tipo, dotacion: found.dotacion }));
    }
  };

  const consumoDiarioTotal = designParams.personas * designParams.dotacion;

  // ── AP/AC DATA LOGIC ──
  const globalResultFria = useMemo(() => SanitaryEngine.auditNetwork("AGUA_FRIA", networks.AGUA_FRIA), [networks.AGUA_FRIA]);
  const globalResultCaliente = useMemo(() => SanitaryEngine.auditNetwork("AGUA_CALIENTE", networks.AGUA_CALIENTE), [networks.AGUA_CALIENTE]);
  
  const currentEngineResult = activeNetwork === "AGUA_FRIA" ? globalResultFria : globalResultCaliente;

  const handleAPChange = (newData: any[]) => {
    const newSegs: SanitarySegment[] = newData.map((row, i) => {
      const existing = networks[activeNetwork as 'AGUA_FRIA'|'AGUA_CALIENTE'][i];
      return {
        ...existing,
        tramo: row.tramo,
        artefactoId: SANITARY_ARTIFACTS.find(a => a.name === row.artefacto)?.id || "wc",
        cantidad: Number(row.cantidad) || 1,
        longitudCm: Number(row.longitudCm) || 100,
        material: row.material || "PVC",
      };
    });
    
    // Update fittings map from inline columns
    const newFittingsMap = { ...fittingsMap };
    newData.forEach((row, i) => {
      const segId = newSegs[i].id;
      newFittingsMap[segId] = {
        codo_90: Number(row.codos90) || 0,
        codo_45: Number(row.codos45) || 0,
        tee_directo: Number(row.tees) || 0
      };
    });

    setFittingsMap(newFittingsMap);
    setNetworks(prev => ({ ...prev, [activeNetwork]: newSegs }));
  };

  const addAPSegment = () => {
    setNetworks(prev => ({ ...prev, [activeNetwork]: [...prev[activeNetwork as 'AGUA_FRIA'|'AGUA_CALIENTE'], buildDefaultSegment()] }));
  };

  const deleteAPSegment = (idx: number) => {
    setNetworks(prev => {
      const list = [...prev[activeNetwork as 'AGUA_FRIA'|'AGUA_CALIENTE']];
      list.splice(idx, 1);
      return { ...prev, [activeNetwork]: list };
    });
  };

  const apColumns: DataGridColumn[] = [
    { key: "tramo", label: "Tramo", type: "text", width: "10%" },
    { key: "artefacto", label: "Artefacto", type: "select", options: SANITARY_ARTIFACTS.map(a => a.name), width: "12%" },
    { key: "cantidad", label: "Cant.", type: "number", width: "6%" },
    { key: "longitudCm", label: "Long.(cm)", type: "number", width: "8%" },
    { key: "material", label: "Material", type: "select", options: ["PVC", "PPR", "Cobre"], width: "10%" },
    { key: "codos90", label: "Codo 90°", type: "number", width: "8%" },
    { key: "codos45", label: "Codo 45°", type: "number", width: "8%" },
    { key: "tees", label: "Tees", type: "number", width: "8%" },
    { key: "longTotal", label: "L.Total(m)", type: "number", readOnly: true, width: "10%" },
    { key: "diametro", label: "Ø Sugerido", type: "number", readOnly: true, width: "10%" },
    { key: "status", label: "Estado", type: "text", readOnly: true, width: "10%", renderCell: (val) => (
      <div className="flex justify-center items-center w-full h-full">
        {val === "CUMPLE" ? (
          <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center"><CheckCircle2 size={14} /></div>
        ) : (
          <div className="w-6 h-6 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center animate-pulse"><AlertTriangle size={14} /></div>
        )}
      </div>
    )}
  ];

  const apData = useMemo(() => {
    if (activeNetwork === "ALCANTARILLADO") return [];
    return networks[activeNetwork as 'AGUA_FRIA'|'AGUA_CALIENTE'].map((s, i) => {
      const aud = currentEngineResult.segmentsAudit[i];
      const fits = fittingsMap[s.id] || {};
      const diam = aud?.diametroComercialMm || 15;
      const lEquiv = calculateTotalEquivalentLength(fits, diam);
      const lTotal = (s.longitudCm / 100) + lEquiv;
      
      return {
        tramo: s.tramo,
        artefacto: SANITARY_ARTIFACTS.find(a => a.id === s.artefactoId)?.name || "",
        cantidad: s.cantidad,
        longitudCm: s.longitudCm,
        material: s.material,
        codos90: fits.codo_90 || 0,
        codos45: fits.codo_45 || 0,
        tees: fits.tee_directo || 0,
        longTotal: lTotal.toFixed(2),
        diametro: diam,
        status: aud?.isValid ? "CUMPLE" : "FALLA"
      };
    });
  }, [networks, activeNetwork, currentEngineResult, fittingsMap]);


  // ── SEWER DATA LOGIC (TARGET 03) ──
  const sewerCamarasResult = useMemo(() => {
    return SewerEngine.auditChamberChain(sewerCamaras, sewerCotaInicial, "downstream", globalResultFria.totalUeh, designParams.tipoEdificacion, []);
  }, [sewerCamaras, sewerCotaInicial, globalResultFria.totalUeh, designParams.tipoEdificacion]);

  const handleSewerCamarasChange = (newData: any[]) => {
    const newCams: CamaraSewer[] = newData.map((row, i) => ({
      ...(sewerCamaras[i] || { id: uid() }),
      nombre: row.nombre,
      longitudM: Number(row.longitudM) || 0,
      pendientePercent: Number(row.pendientePercent) || 1,
      cotaTerreno: Number(row.cotaTerreno) || 100,
      diametroMm: Number(row.diametroMm) || 110,
    }));
    setSewerCamaras(newCams);
  };

  const sewerCamarasColumns: DataGridColumn[] = [
    { key: "nombre", label: "Cámara", type: "text", width: "15%" },
    { key: "cotaTerreno", label: "Cota Terreno(m)", type: "number", width: "20%" },
    { key: "longitudM", label: "L. a Siguiente(m)", type: "number", width: "20%" },
    { key: "pendientePercent", label: "Pendiente(%)", type: "number", width: "20%" },
    { key: "diametroMm", label: "Ø Salida(mm)", type: "select", options: ["110", "160"], width: "25%" },
  ];

  const sewerCamarasData = sewerCamaras.map(c => ({
    nombre: c.nombre,
    cotaTerreno: c.cotaTerreno,
    longitudM: c.longitudM,
    pendientePercent: c.pendientePercent,
    diametroMm: (c.diametroMm || 110).toString()
  }));

  // ── BOM EXTRACTION (TARGET 04) ──
  const bomMaterials = useMemo(() => {
    const bom: BOMItemV1[] = [];
    
    networks.AGUA_FRIA.forEach((s, i) => {
      const aud = globalResultFria.segmentsAudit[i];
      bom.push({ code: `pipe_${s.id}`, description: `Tubería ${s.material} ${aud?.diametroComercialMm}mm (Agua Fría)`, category: "Materiales", quantity: Number((s.longitudCm / 100).toFixed(2)), unit: "m" });
    });
    networks.AGUA_CALIENTE.forEach((s, i) => {
      const aud = globalResultCaliente.segmentsAudit[i];
      bom.push({ code: `pipe_${s.id}`, description: `Tubería ${s.material} ${aud?.diametroComercialMm}mm (Agua Caliente)`, category: "Materiales", quantity: Number((s.longitudCm / 100).toFixed(2)), unit: "m" });
    });

    Object.entries(fittingsMap).forEach(([segId, fits]) => {
      let diam = 15;
      const sFriaIdx = networks.AGUA_FRIA.findIndex(x => x.id === segId);
      if (sFriaIdx >= 0) diam = globalResultFria.segmentsAudit[sFriaIdx]?.diametroComercialMm || 15;
      const sCalIdx = networks.AGUA_CALIENTE.findIndex(x => x.id === segId);
      if (sCalIdx >= 0) diam = globalResultCaliente.segmentsAudit[sCalIdx]?.diametroComercialMm || 15;

      const items = fittingsToBOMItems(fits, diam);
      items.forEach(it => {
        bom.push({ code: `fit_${segId}_${it.nombre.replace(/\s+/g, '_')}`, description: `${it.nombre} ${it.diametroMm}mm`, category: "Piezas Especiales", quantity: it.cantidad, unit: "un" });
      });
    });

    sewerCamaras.forEach(c => {
      bom.push({ code: `sewer_pipe_${c.id}`, description: `Tubería PVC Sanitario ${c.diametroMm}mm`, category: "Materiales Alcantarillado", quantity: c.longitudM, unit: "m" });
    });
    
    sewerCamarasResult.forEach(cr => {
      const depthM = cr.alturaMm / 1000;
      const depthClass = depthM <= 1.0 ? "hasta 1.0m" : (depthM <= 1.5 ? "hasta 1.5m" : "sobre 1.5m");
      bom.push({ code: `chamber_${cr.camara.id}`, description: `Cámara de Inspección (${depthClass})`, category: "Materiales Alcantarillado", quantity: 1, unit: "un" });
    });

    const map = SanitaryEngine.calculateMAP(globalResultFria.maxQmpLmin);
    if (map > 0) {
      bom.push({ code: 'map', description: `Medidor de Agua Potable (MAP) ${map}mm`, category: "Materiales", quantity: 1, unit: "un" });
    }

    return bom;
  }, [networks, globalResultFria, globalResultCaliente, fittingsMap, sewerCamaras, sewerCamarasResult]);

  const previewPDF = async () => {
    try {
      const { SanitarioMemoGenerator } = await import("@/lib/services/pdf/generators/SanitarioMemoGenerator");
      const generator = new SanitarioMemoGenerator();
      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: { lat: "-33.4569", lng: "-70.6483", address: "Av. Principal 1234, Santiago" },
        auditResult: globalResultFria,
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL")
      };
      const doc = generator.generate(payload);
      const blob = doc.output("blob");
      window.open(URL.createObjectURL(blob), "_blank");
    } catch (err) {
      console.error("Error previsualizando PDF de Sanitario:", err);
    }
  };

  const generatePDF = async () => {
    try {
      const { SanitarioMemoGenerator } = await import("@/lib/services/pdf/generators/SanitarioMemoGenerator");
      const generator = new SanitarioMemoGenerator();
      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: { lat: "-33.4569", lng: "-70.6483", address: "Av. Principal 1234, Santiago" },
        auditResult: globalResultFria,
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL")
      };
      generator.generate(payload);
      generator.save(`Memoria_SANITARIA_RIDAA_${isToolMode ? "TOOL" : effectiveProjectId}.pdf`);
    } catch (err) {
      console.error("Error generando PDF:", err);
    }
  };

  if (loading) return <div className="flex justify-center p-20"><Activity className="animate-spin text-teal-500" /></div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 md:p-8 pb-24 text-slate-800 dark:text-slate-200">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
        <div className="flex items-center gap-4">
          {!isToolMode && (
            <button onClick={() => router.push(`/dashboard/proyectos/${projectId}`)} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border rounded-xl text-slate-500 hover:text-teal-500 text-[10px] uppercase font-black">
              <ChevronLeft size={14} /> Volver
            </button>
          )}
          <div>
            <h1 className="text-xl md:text-2xl font-black uppercase flex items-center gap-2">
              <Droplets className="text-teal-500" size={24} /> Motor RIDAA Sanitario
            </h1>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{projectName} // Módulo Enterprise</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <DataBridgeButton projectId={effectiveProjectId} moduleType="sanitario" currentData={bomMaterials} />
          <button onClick={() => setShowPreview(true)} className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 text-white rounded-xl text-[10px] font-black uppercase"><Eye size={14} className="text-teal-400" /> Previsualizar</button>
          <button onClick={generatePDF} className="flex items-center gap-2 px-6 py-2.5 bg-white border rounded-xl text-[10px] font-black uppercase text-slate-800"><FileDown size={14} className="text-teal-500" /> Exportar</button>
          <button onClick={previewPDF} className="flex items-center gap-2 px-6 py-2.5 border-2 border-teal-500 text-teal-600 hover:bg-teal-50 rounded-xl text-[10px] font-black uppercase"><Eye size={14} /> Previsualizar</button>
        </div>
      </div>

      {/* DESIGN PARAMS PANEL (TARGET 01) */}
      <div className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border border-white/20 dark:border-white/10 rounded-2xl p-6 mb-8 shadow-sm">
        <h3 className="text-xs font-black uppercase text-slate-500 mb-4 flex items-center gap-2"><Layout size={14} /> Parámetros de Diseño RIDAA</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-slate-400">Tipo de Edificación</label>
            <select className="w-full bg-slate-50 dark:bg-slate-800 border p-3 rounded-xl text-sm font-bold" value={designParams.tipoEdificacion} onChange={e => handleEdificacionChange(e.target.value)}>
              {dotacionesDiarias.map(d => <option key={d.recinto} value={d.recinto}>{d.recinto}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-slate-400">Personas/Usuarios</label>
            <input type="number" className="w-full bg-slate-50 dark:bg-slate-800 border p-3 rounded-xl text-sm font-bold" value={designParams.personas} onChange={e => setDesignParams(prev => ({ ...prev, personas: Number(e.target.value) }))} />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-slate-400">Dotación (L/hab/día)</label>
            <input type="number" className="w-full bg-slate-50 dark:bg-slate-800 border p-3 rounded-xl text-sm font-bold" value={designParams.dotacion} onChange={e => setDesignParams(prev => ({ ...prev, dotacion: Number(e.target.value) }))} />
          </div>
          <div className="p-4 bg-teal-50 dark:bg-teal-900/20 rounded-xl border border-teal-100 dark:border-teal-900/50 flex flex-col justify-center">
            <p className="text-[10px] font-bold uppercase text-teal-600 dark:text-teal-400">Consumo Diario Total</p>
            <p className="text-2xl font-black text-teal-700 dark:text-teal-300">{consumoDiarioTotal} <span className="text-sm">L/día</span></p>
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="flex gap-2 mb-6">
        {(["AGUA_FRIA", "AGUA_CALIENTE", "ALCANTARILLADO"] as SanitaryNetworkType[]).map(t => (
          <button key={t} onClick={() => setActiveNetwork(t)} className={cn("px-5 py-3 rounded-xl text-[10px] font-black uppercase border", t === activeNetwork ? "bg-teal-50 border-teal-300 text-teal-700" : "bg-white text-slate-500 hover:bg-slate-50")}>
            {t.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        </div>

      {/* SECCIÓN DE RESULTADOS NORMATIVOS */}
      <div className="mt-8">
        <PlanillaTecnica
          titulo="Memoria de Cálculo Sanitario"
          especialidad="sanitario"
          normativa="DS N°50 — RIDAA"
          proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
        >
          <TablaResultados
            titulo="Resultados de Validación Normativa"
            resultados={[
              {
                descripcion: "Consumo Diario Total",
                valorCalculado: consumoDiarioTotal,
                unidad: "L/día",
                limiteNormativo: "N/A",
                cumple: true,
                normativa: "RIDAA"
              },
              {
                descripcion: "Unidades de Equivalencia Hidráulica (UEH)",
                valorCalculado: globalResultFria.totalUeh,
                unidad: "UEH",
                limiteNormativo: "N/A",
                cumple: true,
                normativa: "RIDAA Anexo N°3"
              },
              {
                descripcion: "Gasto Máximo Probable (QMP)",
                valorCalculado: globalResultFria.maxQmpLmin.toFixed(2),
                unidad: "L/min",
                limiteNormativo: "N/A",
                cumple: true,
                normativa: "RIDAA Anexo N°3"
              },
              {
                descripcion: "Diámetro Medidor MAP Sugerido",
                valorCalculado: globalResultFria.medidorSugeridoMm,
                unidad: "mm",
                limiteNormativo: "Según Consumo",
                cumple: true,
                normativa: "RIDAA"
              },
              {
                descripcion: "Velocidad en Tuberías (Agua)",
                valorCalculado: activeNetwork !== "ALCANTARILLADO" ? (currentEngineResult.isValid ? "Dentro de norma" : "Excedida") : "-",
                unidad: "m/s",
                limiteNormativo: "Int: 2.0 m/s | Ext: 2.5 m/s",
                cumple: activeNetwork !== "ALCANTARILLADO" ? currentEngineResult.isValid : true,
                normativa: "DS N°50 Art. 52"
              },
              {
                descripcion: "Cotas y Pendientes de Alcantarillado",
                valorCalculado: sewerCamaras.length > 0 ? (sewerCamarasResult.every(c => c.isValid) ? "Adecuadas" : "Infracción") : "-",
                unidad: "% / m",
                limiteNormativo: "Pend. min 3% / Altura admisible",
                cumple: sewerCamarasResult.length === 0 || sewerCamarasResult.every(c => c.isValid),
                normativa: "DS N°50 Art. 82"
              }
            ]}
          />

          {/* Errores detallados (solo si hay infracciones) */}
          {activeNetwork !== "ALCANTARILLADO" && currentEngineResult?.segmentsAudit.filter(s => !s.isValid).length > 0 && (
            <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-lg">
              <h4 className="text-sm font-bold text-red-800 uppercase mb-2">Detalle Infracciones Agua Potable</h4>
              {currentEngineResult?.segmentsAudit.filter(s => !s.isValid).map(sAud => (
                <div key={sAud.segmentId} className="mb-2 text-sm text-red-700">
                  <span className="font-semibold">Tramo {networks[activeNetwork as 'AGUA_FRIA'|'AGUA_CALIENTE'].find(s => s.id === sAud.segmentId)?.tramo}:</span> {sAud.warnings.join(" - ")}
                </div>
              ))}
            </div>
          )}

          {activeNetwork === "ALCANTARILLADO" && sewerCamarasResult.filter(c => !c.isValid).length > 0 && (
            <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-lg">
              <h4 className="text-sm font-bold text-red-800 uppercase mb-2">Detalle Infracciones Alcantarillado</h4>
              {sewerCamarasResult.filter(c => !c.isValid).map(cAud => (
                <div key={cAud.camara.id} className="mb-2 text-sm text-red-700">
                  <span className="font-semibold">Cámara {cAud.camara.nombre}:</span> {cAud.warnings.join(" - ")}
                </div>
              ))}
            </div>
          )}

          {/* Botones de Exportación */}
          <div className="flex gap-3 mt-6 no-print">
            <button
              onClick={() => exportarMemoriaPDF("Memoria-Sanitario-EstudiosMVP")}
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
                  especialidad: "sanitario",
                  normativaAplicable: ["DS N°50 — RIDAA", "NCh 2485"],
                  descripcionProyecto: `Instalaciones sanitarias para ${designParams.tipoEdificacion}. ${designParams.personas} usuarios, dotación de ${designParams.dotacion} L/hab/día.`,
                  parametrosDiseno: {
                    "Tipo Edificación": designParams.tipoEdificacion,
                    "Personas": designParams.personas,
                    "Dotación": `${designParams.dotacion} L/hab/día`,
                    "Consumo Diario Total": `${consumoDiarioTotal} L/día`,
                  },
                  resultadosCalculo: [
                    { descripcion: "Consumo Diario Total", valor: consumoDiarioTotal, unidad: "L/día", limiteNormativo: "N/A", normativa: "RIDAA", cumple: true },
                    { descripcion: "UEH Totales", valor: globalResultFria.totalUeh, unidad: "UEH", limiteNormativo: "N/A", normativa: "RIDAA Anexo N°3", cumple: true },
                    { descripcion: "QMP Agua Fría", valor: Number(globalResultFria.maxQmpLmin.toFixed(2)), unidad: "L/min", limiteNormativo: "N/A", normativa: "RIDAA Anexo N°3", cumple: true },
                    { descripcion: "Diámetro MAP Sugerido", valor: globalResultFria.medidorSugeridoMm, unidad: "mm", limiteNormativo: "Según Consumo", normativa: "RIDAA", cumple: true },
                    { descripcion: "Velocidad en Tuberías (AF)", valor: currentEngineResult.isValid ? "Dentro de norma" : "Excedida", unidad: "m/s", limiteNormativo: "Int: 2.0 / Ext: 2.5 m/s", normativa: "DS N°50 Art. 52", cumple: currentEngineResult.isValid },
                    { descripcion: "Cotas Alcantarillado", valor: sewerCamarasResult.every(c => c.isValid) ? "Adecuadas" : "Infracción", unidad: "% / m", limiteNormativo: "Pend. min 3%", normativa: "DS N°50 Art. 82", cumple: sewerCamarasResult.length === 0 || sewerCamarasResult.every(c => c.isValid) },
                  ],
                  conclusiones: globalResultFria.isValid
                    ? `La instalación sanitaria cumple con los requisitos del DS N°50 (RIDAA). El consumo diario de ${consumoDiarioTotal} L/día y el caudal máximo probable de ${globalResultFria.maxQmpLmin.toFixed(2)} L/min están dentro de los parámetros normativos.`
                    : `Se detectaron incumplimientos en la red de agua potable. Se requiere revisión de los tramos marcados con infracción antes de la presentación al SERVIU/DOM.`,
                };
                exportarMemoriaDOCX(memoriaData, "Memoria-Sanitario-EstudiosMVP");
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
