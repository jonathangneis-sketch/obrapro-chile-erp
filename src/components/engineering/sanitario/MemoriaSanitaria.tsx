"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import {
  Droplets,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronLeft,
  Activity,
  FileDown,
  Layout,
  Eye,
  X,
  Database,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// Engines
import {
  SanitaryEngine,
  SanitarySegment,
  SanitaryNetworkType,
  NetworkAuditResult,
  SANITARY_ARTIFACTS,
} from "@/lib/engines/sanitary";
import {
  SewerEngine,
  CamaraSewer,
  CamaraSewerResult,
  SewerTramo,
  SewerTramoResult,
} from "@/lib/engines/sewer";
import { LogicQMPExcepciones } from "@/lib/engines/logic-qmp-excepciones";

// Data
import { dotacionesDiarias } from "@/lib/data/sanitaryData";
import {
  FittingCount,
  calculateTotalEquivalentLength,
  fittingsToBOMItems,
} from "@/lib/data/equivalentLengthData";

// UI Components
import { StatusBadge } from "@/components/kernel/BaseElements";
import EnterpriseDataGrid, {
  DataGridColumn,
} from "@/components/ui/EnterpriseDataGrid";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { cn } from "@/lib/utils";
import { BOMItemV1 } from "@/types/engineering";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import {
  TablaResultados,
  FilaResultado,
} from "@/components/ui/TablaResultados";
import { exportarMemoriaPDF } from "@/lib/export/exportPDF";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { MemoriaExplicativa } from "@/lib/memoria-template";
import { projectService } from "@/lib/services/projectService";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";

let _sanUidCtr = 0;
function uid(): string {
  return `san_${++_sanUidCtr}`;
}

function buildDefaultSegment(): SanitarySegment {
  return {
    id: uid(),
    tramo: "T-01",
    artefactoId: "wc",
    cantidad: 1,
    longitudCm: 200,
    material: "PVC",
  };
}

function buildDefaultCamara(): CamaraSewer {
  return {
    id: uid(),
    nombre: "CI-1",
    longitudM: 10,
    pendientePercent: 3,
    cotaTerreno: 100,
    diametroMm: 110,
  };
}

function buildDefaultSewerTramo(): SewerTramo {
  return {
    id: uid(),
    nudoOrigen: "CI-1",
    nudoDestino: "CI-2",
    longitudM: 10,
    pendientePercent: 3,
    diametroMm: 110,
    uehAcumuladas: 10,
    cotaTerrenoOrigen: 100,
    cotaTerrenoDestino: 99,
  };
}

interface DesignParams {
  tipoEdificacion: string;
  personas: number;
  dotacion: number;
}

/** Estado persistido por proyecto (Firestore vía estadoHerramientaService). */
interface SanitarioProyectoEstado {
  networks: Record<SanitaryNetworkType, SanitarySegment[]>;
  fittingsMap: Record<string, FittingCount>;
  sewerCamaras: CamaraSewer[];
  sewerTramos: SewerTramo[];
  designParams: DesignParams;
  sewerCotaInicial: number;
}

function construirEstadoInicial(): SanitarioProyectoEstado {
  return {
    networks: {
      AGUA_FRIA: [buildDefaultSegment(), buildDefaultSegment()],
      AGUA_CALIENTE: [],
      ALCANTARILLADO: [], // compat legado — el alcantarillado usa estado especializado
    },
    fittingsMap: {},
    sewerCamaras: [buildDefaultCamara()],
    sewerTramos: [buildDefaultSewerTramo()],
    designParams: {
      tipoEdificacion: "Vivienda Unifamiliar",
      personas: 4,
      dotacion: 150,
    },
    sewerCotaInicial: 98.5,
  };
}

export default function MemoriaSanitaria({
  projectId,
}: {
  projectId?: string;
}) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_sanitary_v2";
  const isToolMode = !projectId;

  const [projectName, setProjectName] = useState(
    "SALA DE INGENIERÍA SANITARIA",
  );
  const [showPreview, setShowPreview] = useState(false);
  const [activeNetwork, setActiveNetwork] =
    useState<SanitaryNetworkType>("AGUA_FRIA");

  // ── Persistencia — Firestore vía estadoHerramientaService ──────────────────
  const { estado, setEstado, cargando, guardando, version } =
    useEstadoHerramienta<SanitarioProyectoEstado>(
      projectId ?? null,
      "sanitario-proyecto",
      construirEstadoInicial(),
    );
  const {
    networks,
    fittingsMap,
    sewerCamaras,
    designParams,
    sewerCotaInicial,
  } = estado;

  const setNetworks = useCallback(
    (
      fn: (
        prev: Record<SanitaryNetworkType, SanitarySegment[]>,
      ) => Record<SanitaryNetworkType, SanitarySegment[]>,
    ) => setEstado((prev) => ({ ...prev, networks: fn(prev.networks) })),
    [setEstado],
  );
  const setSewerCamaras = useCallback(
    (fn: (prev: CamaraSewer[]) => CamaraSewer[]) =>
      setEstado((prev) => ({ ...prev, sewerCamaras: fn(prev.sewerCamaras) })),
    [setEstado],
  );
  const setDesignParams = useCallback(
    (fn: (prev: DesignParams) => DesignParams) =>
      setEstado((prev) => ({ ...prev, designParams: fn(prev.designParams) })),
    [setEstado],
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
      const legado = raw ? JSON.parse(raw)?.sanitario_v2 : null;
      if (legado?.networks) {
        const base = construirEstadoInicial();
        setEstado(
          {
            networks: legado.networks ?? base.networks,
            fittingsMap: legado.fittingsMap ?? base.fittingsMap,
            sewerCamaras: legado.sewerCamaras ?? base.sewerCamaras,
            sewerTramos: legado.sewerTramos ?? base.sewerTramos,
            designParams: legado.designParams ?? base.designParams,
            sewerCotaInicial: legado.sewerCotaInicial ?? base.sewerCotaInicial,
          },
          "Migración de datos legados (localStorage)",
        );
      }
    } catch {
      /* dato legado ilegible — se ignora */
    }
  }, [cargando, version, effectiveProjectId, setEstado]);

  // Nombre del proyecto — Firestore (capa servicio).
  useEffect(() => {
    if (isToolMode) return;
    let cancelado = false;
    projectService.getProjectDetails(effectiveProjectId).then((p) => {
      if (cancelado || !p) return;
      const data = p as { nombre?: string };
      setProjectName(data.nombre || "PROYECTO DESCONOCIDO");
    });
    return () => {
      cancelado = true;
    };
  }, [isToolMode, effectiveProjectId]);

  // ── DESIGN PARAMS HANDLERS ──
  const handleEdificacionChange = (tipo: string) => {
    const found = dotacionesDiarias.find((d) => d.recinto === tipo);
    if (found) {
      setDesignParams((prev) => ({
        ...prev,
        tipoEdificacion: tipo,
        dotacion: found.dotacion,
      }));
    }
  };

  const consumoDiarioTotal = designParams.personas * designParams.dotacion;

  // ── AP/AC DATA LOGIC ──
  const globalResultFria = useMemo(
    () => SanitaryEngine.auditNetwork("AGUA_FRIA", networks.AGUA_FRIA),
    [networks.AGUA_FRIA],
  );
  const globalResultCaliente = useMemo(
    () => SanitaryEngine.auditNetwork("AGUA_CALIENTE", networks.AGUA_CALIENTE),
    [networks.AGUA_CALIENTE],
  );

  const currentEngineResult =
    activeNetwork === "AGUA_FRIA" ? globalResultFria : globalResultCaliente;

  // NCh2485 Art.5.2.1 — Excepciones QMP (1, 2, o ≥3 artefactos)
  const qmpExcepcionFria = useMemo(() => {
    const artefactos = networks.AGUA_FRIA.map((seg) => ({
      id: seg.artefactoId,
      cantidad: seg.cantidad,
    }));
    if (artefactos.length === 0) return null;
    return LogicQMPExcepciones.calcularQMP(artefactos);
  }, [networks.AGUA_FRIA]);

  const handleAPChange = (newData: Record<string, unknown>[]) => {
    const newSegs: SanitarySegment[] = newData.map((row, i) => {
      const existing =
        networks[activeNetwork as "AGUA_FRIA" | "AGUA_CALIENTE"][i];
      return {
        ...existing,
        tramo: String(row.tramo ?? ""),
        artefactoId:
          SANITARY_ARTIFACTS.find((a) => a.name === row.artefacto)?.id || "wc",
        cantidad: Number(row.cantidad) || 1,
        longitudCm: Number(row.longitudCm) || 100,
        material: (row.material as SanitarySegment["material"]) || "PVC",
      };
    });

    // Update fittings map from inline columns
    const newFittingsMap = { ...fittingsMap };
    newData.forEach((row, i) => {
      const segId = newSegs[i].id;
      newFittingsMap[segId] = {
        codo_90: Number(row.codos90) || 0,
        codo_45: Number(row.codos45) || 0,
        tee_directo: Number(row.tees) || 0,
      };
    });

    // Una sola escritura: evita versiones de auditoría redundantes
    setEstado((prev) => ({
      ...prev,
      fittingsMap: newFittingsMap,
      networks: { ...prev.networks, [activeNetwork]: newSegs },
    }));
  };

  const addAPSegment = () => {
    setNetworks((prev) => ({
      ...prev,
      [activeNetwork]: [
        ...prev[activeNetwork as "AGUA_FRIA" | "AGUA_CALIENTE"],
        buildDefaultSegment(),
      ],
    }));
  };

  const deleteAPSegment = (idx: number) => {
    setNetworks((prev) => {
      const list = [...prev[activeNetwork as "AGUA_FRIA" | "AGUA_CALIENTE"]];
      list.splice(idx, 1);
      return { ...prev, [activeNetwork]: list };
    });
  };

  const apColumns: DataGridColumn[] = [
    { key: "tramo", label: "Tramo", type: "text", width: "10%" },
    {
      key: "artefacto",
      label: "Artefacto",
      type: "select",
      options: SANITARY_ARTIFACTS.map((a) => a.name),
      width: "12%",
    },
    { key: "cantidad", label: "Cant.", type: "number", width: "6%" },
    { key: "longitudCm", label: "Long.(cm)", type: "number", width: "8%" },
    {
      key: "material",
      label: "Material",
      type: "select",
      options: ["PVC", "PPR", "Cobre"],
      width: "10%",
    },
    { key: "codos90", label: "Codo 90°", type: "number", width: "8%" },
    { key: "codos45", label: "Codo 45°", type: "number", width: "8%" },
    { key: "tees", label: "Tees", type: "number", width: "8%" },
    {
      key: "longTotal",
      label: "L.Total(m)",
      type: "number",
      readOnly: true,
      width: "10%",
    },
    {
      key: "diametro",
      label: "Ø Sugerido",
      type: "number",
      readOnly: true,
      width: "10%",
    },
    {
      key: "status",
      label: "Estado",
      type: "text",
      readOnly: true,
      width: "10%",
      renderCell: (val) => (
        <div className="flex justify-center items-center w-full h-full">
          {val === "CUMPLE" ? (
            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 size={14} />
            </div>
          ) : (
            <div className="w-6 h-6 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center animate-pulse">
              <AlertTriangle size={14} />
            </div>
          )}
        </div>
      ),
    },
  ];

  const apData = useMemo(() => {
    if (activeNetwork === "ALCANTARILLADO") return [];
    return networks[activeNetwork as "AGUA_FRIA" | "AGUA_CALIENTE"].map(
      (s, i) => {
        const aud = currentEngineResult.segmentsAudit[i];
        const fits = fittingsMap[s.id] || {};
        const diam = aud?.diametroComercialMm || 15;
        const lEquiv = calculateTotalEquivalentLength(fits, diam);
        const lTotal = s.longitudCm / 100 + lEquiv;

        return {
          tramo: s.tramo,
          artefacto:
            SANITARY_ARTIFACTS.find((a) => a.id === s.artefactoId)?.name || "",
          cantidad: s.cantidad,
          longitudCm: s.longitudCm,
          material: s.material,
          codos90: fits.codo_90 || 0,
          codos45: fits.codo_45 || 0,
          tees: fits.tee_directo || 0,
          longTotal: lTotal.toFixed(2),
          diametro: diam,
          status: aud?.isValid ? "CUMPLE" : "FALLA",
        };
      },
    );
  }, [networks, activeNetwork, currentEngineResult, fittingsMap]);

  // ── SEWER DATA LOGIC (TARGET 03) ──
  const sewerCamarasResult = useMemo(() => {
    return SewerEngine.auditChamberChain(
      sewerCamaras,
      sewerCotaInicial,
      "downstream",
      globalResultFria.totalUeh,
      designParams.tipoEdificacion,
      [],
    );
  }, [
    sewerCamaras,
    sewerCotaInicial,
    globalResultFria.totalUeh,
    designParams.tipoEdificacion,
  ]);

  const handleSewerCamarasChange = (newData: Record<string, unknown>[]) => {
    const newCams: CamaraSewer[] = newData.map((row, i) => ({
      ...(sewerCamaras[i] || { id: uid() }),
      nombre: String(row.nombre ?? ""),
      longitudM: Number(row.longitudM) || 0,
      pendientePercent: Number(row.pendientePercent) || 1,
      cotaTerreno: Number(row.cotaTerreno) || 100,
      diametroMm: Number(row.diametroMm) || 110,
    }));
    setSewerCamaras(() => newCams);
  };

  const sewerCamarasColumns: DataGridColumn[] = [
    { key: "nombre", label: "Cámara", type: "text", width: "15%" },
    {
      key: "cotaTerreno",
      label: "Cota Terreno(m)",
      type: "number",
      width: "20%",
    },
    {
      key: "longitudM",
      label: "L. a Siguiente(m)",
      type: "number",
      width: "20%",
    },
    {
      key: "pendientePercent",
      label: "Pendiente(%)",
      type: "number",
      width: "20%",
    },
    {
      key: "diametroMm",
      label: "Ø Salida(mm)",
      type: "select",
      options: ["110", "160"],
      width: "25%",
    },
  ];

  const sewerCamarasData = sewerCamaras.map((c) => ({
    nombre: c.nombre,
    cotaTerreno: c.cotaTerreno,
    longitudM: c.longitudM,
    pendientePercent: c.pendientePercent,
    diametroMm: (c.diametroMm || 110).toString(),
  }));

  // ── BOM EXTRACTION (TARGET 04) ──
  const bomMaterials = useMemo(() => {
    const bom: BOMItemV1[] = [];

    networks.AGUA_FRIA.forEach((s, i) => {
      const aud = globalResultFria.segmentsAudit[i];
      bom.push({
        code: `pipe_${s.id}`,
        description: `Tubería ${s.material} ${aud?.diametroComercialMm}mm (Agua Fría)`,
        category: "Materiales",
        quantity: Number((s.longitudCm / 100).toFixed(2)),
        unit: "m",
      });
    });
    networks.AGUA_CALIENTE.forEach((s, i) => {
      const aud = globalResultCaliente.segmentsAudit[i];
      bom.push({
        code: `pipe_${s.id}`,
        description: `Tubería ${s.material} ${aud?.diametroComercialMm}mm (Agua Caliente)`,
        category: "Materiales",
        quantity: Number((s.longitudCm / 100).toFixed(2)),
        unit: "m",
      });
    });

    Object.entries(fittingsMap).forEach(([segId, fits]) => {
      let diam = 15;
      const sFriaIdx = networks.AGUA_FRIA.findIndex((x) => x.id === segId);
      if (sFriaIdx >= 0)
        diam =
          globalResultFria.segmentsAudit[sFriaIdx]?.diametroComercialMm || 15;
      const sCalIdx = networks.AGUA_CALIENTE.findIndex((x) => x.id === segId);
      if (sCalIdx >= 0)
        diam =
          globalResultCaliente.segmentsAudit[sCalIdx]?.diametroComercialMm ||
          15;

      const items = fittingsToBOMItems(fits, diam);
      items.forEach((it) => {
        bom.push({
          code: `fit_${segId}_${it.nombre.replace(/\s+/g, "_")}`,
          description: `${it.nombre} ${it.diametroMm}mm`,
          category: "Piezas Especiales",
          quantity: it.cantidad,
          unit: "un",
        });
      });
    });

    sewerCamaras.forEach((c) => {
      bom.push({
        code: `sewer_pipe_${c.id}`,
        description: `Tubería PVC Sanitario ${c.diametroMm}mm`,
        category: "Materiales Alcantarillado",
        quantity: c.longitudM,
        unit: "m",
      });
    });

    sewerCamarasResult.forEach((cr) => {
      const depthM = cr.alturaMm / 1000;
      const depthClass =
        depthM <= 1.0
          ? "hasta 1.0m"
          : depthM <= 1.5
            ? "hasta 1.5m"
            : "sobre 1.5m";
      bom.push({
        code: `chamber_${cr.camara.id}`,
        description: `Cámara de Inspección (${depthClass})`,
        category: "Materiales Alcantarillado",
        quantity: 1,
        unit: "un",
      });
    });

    const map = SanitaryEngine.calculateMAP(globalResultFria.maxQmpLmin);
    if (map > 0) {
      bom.push({
        code: "map",
        description: `Medidor de Agua Potable (MAP) ${map}mm`,
        category: "Materiales",
        quantity: 1,
        unit: "un",
      });
    }

    return bom;
  }, [
    networks,
    globalResultFria,
    globalResultCaliente,
    fittingsMap,
    sewerCamaras,
    sewerCamarasResult,
  ]);

  const previewPDF = async () => {
    try {
      const { SanitarioMemoGenerator } =
        await import("@/lib/services/pdf/generators/SanitarioMemoGenerator");
      const generator = new SanitarioMemoGenerator();
      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: {
          lat: "-33.4569",
          lng: "-70.6483",
          address: "Av. Principal 1234, Santiago",
        },
        auditResult: globalResultFria,
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL"),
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
      const { SanitarioMemoGenerator } =
        await import("@/lib/services/pdf/generators/SanitarioMemoGenerator");
      const generator = new SanitarioMemoGenerator();
      const payload = {
        projectId: isToolMode ? undefined : effectiveProjectId,
        projectName: projectName,
        clientName: "Cliente Proyecto (ObraPro)",
        location: {
          lat: "-33.4569",
          lng: "-70.6483",
          address: "Av. Principal 1234, Santiago",
        },
        auditResult: globalResultFria,
        bomData: bomMaterials,
        date: new Date().toLocaleDateString("es-CL"),
      };
      generator.generate(payload);
      generator.save(
        `Memoria_SANITARIA_RIDAA_${isToolMode ? "TOOL" : effectiveProjectId}.pdf`,
      );
    } catch (err) {
      console.error("Error generando PDF:", err);
    }
  };

  if (cargando)
    return (
      <div className="flex justify-center p-20">
        <Activity className="animate-spin text-teal-500" />
      </div>
    );

  return (
    <div className="min-h-screen bg-base p-4 md:p-8 pb-24 text-primary">
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-transparent to-teal-500/5 p-6 mb-8">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {!isToolMode && (
              <button
                onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-surface/50 hover:bg-surface border border-cyan-200/50 hover:border-cyan-500/50 rounded-xl text-muted hover:text-cyan-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-card"
              >
                <ChevronLeft size={14} /> Volver
              </button>
            )}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center shadow-lg shadow-cyan-500/10">
                  <Droplets size={18} className="text-cyan-500" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-cyan-600/70 uppercase tracking-[0.3em]">
                    RIDAA — Instalaciones Sanitarias
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                    <span className="text-[9px] text-cyan-600/70 font-semibold">
                      {projectName}
                    </span>
                  </div>
                </div>
              </div>
              <h1
                className="text-3xl font-black tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Memoria de Cálculo Sanitaria
              </h1>
              <p
                className="text-sm mt-0.5"
                style={{ color: "var(--text-secondary)" }}
              >
                Agua Potable y Alcantarillado
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <DataBridgeButton
              projectId={effectiveProjectId}
              moduleType="sanitario"
              currentData={bomMaterials}
            />

            <button
              onClick={() =>
                setEstado((prev) => ({ ...prev }), "Guardado manual")
              }
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all hover:scale-[1.02] bg-surface border-default text-primary hover:bg-base"
            >
              <Database size={14} className="text-cyan-500" />
              {guardando ? "Guardando…" : "Guardar Nube"}
            </button>
            <button
              onClick={previewPDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-cyan-500/20 bg-gradient-to-r from-cyan-600 to-cyan-500 text-white"
            >
              <Eye size={14} /> Previsualizar PDF
            </button>
            <button
              disabled
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-default bg-elevated text-muted text-xs font-semibold cursor-not-allowed"
            >
              <FileDown size={14} /> Exportar Word
            </button>
            {!isToolMode && (
              <button
                onClick={() =>
                  router.push(
                    `/dashboard/proyectos/${projectId}/herramientas/apu`,
                  )
                }
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all hover:opacity-80"
                style={{
                  borderColor: "#2D6BE4",
                  color: "#2D6BE4",
                  background: "var(--bg-elevated)",
                }}
                title="Ir al APU para costear materiales sanitarios"
              >
                <Activity size={14} /> → APU
              </button>
            )}
            <button
              onClick={() => {
                if (confirm("¿Limpiar todos los tramos?")) {
                  setEstado(construirEstadoInicial(), "Limpieza de tramos");
                }
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 bg-surface hover:bg-red-50 text-xs font-bold transition-all hover:scale-[1.02]"
            >
              <X size={14} /> Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* DESIGN PARAMS PANEL */}
      <div className="bg-surface border border-default rounded-2xl p-6 mb-8 shadow-card">
        <h3 className="text-xs font-black uppercase text-muted mb-4 flex items-center gap-2">
          <Layout size={14} /> Parámetros de Diseño RIDAA
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-muted">
              Tipo de Edificación
            </label>
            <select
              className="w-full bg-base border border-default p-3 rounded-xl text-sm font-bold"
              value={designParams.tipoEdificacion}
              onChange={(e) => handleEdificacionChange(e.target.value)}
            >
              {dotacionesDiarias.map((d) => (
                <option key={d.recinto} value={d.recinto}>
                  {d.recinto}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-muted">
              Personas/Usuarios
            </label>
            <input
              type="number"
              className="w-full bg-base border border-default p-3 rounded-xl text-sm font-bold"
              value={designParams.personas}
              onChange={(e) =>
                setDesignParams((prev) => ({
                  ...prev,
                  personas: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-muted">
              Dotación (L/hab/día)
            </label>
            <input
              type="number"
              className="w-full bg-base border border-default p-3 rounded-xl text-sm font-bold"
              value={designParams.dotacion}
              onChange={(e) =>
                setDesignParams((prev) => ({
                  ...prev,
                  dotacion: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="p-4 bg-teal-50 rounded-xl border border-teal-100 flex flex-col justify-center">
            <p className="text-[10px] font-bold uppercase text-teal-600">
              Consumo Diario Total
            </p>
            <p className="text-2xl font-black text-teal-700">
              {consumoDiarioTotal} <span className="text-sm">L/día</span>
            </p>
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="flex gap-2 mb-6">
        {(
          [
            "AGUA_FRIA",
            "AGUA_CALIENTE",
            "ALCANTARILLADO",
          ] as SanitaryNetworkType[]
        ).map((t) => (
          <button
            key={t}
            onClick={() => setActiveNetwork(t)}
            className={cn(
              "px-5 py-3 rounded-xl text-[10px] font-black uppercase border",
              t === activeNetwork
                ? "bg-teal-50 border-teal-300 text-teal-700"
                : "bg-surface text-muted hover:bg-base",
            )}
          >
            {t.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {activeNetwork !== "ALCANTARILLADO" ? (
          <div className="lg:col-span-12 space-y-6">
            <div className="bg-surface border border-default rounded-xl p-2 md:p-3 shadow-card overflow-x-auto">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-subtle">
                <h3 className="text-xs font-black text-primary uppercase tracking-wide">
                  Tramos — {activeNetwork.replace("_", " ")}
                </h3>
                <button
                  onClick={addAPSegment}
                  className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md"
                >
                  <Plus size={12} /> Agregar Tramo
                </button>
              </div>
              <EnterpriseDataGrid
                columns={apColumns}
                data={apData}
                onChange={handleAPChange}
                onDeleteRow={(idx) => {
                  const list =
                    networks[activeNetwork as "AGUA_FRIA" | "AGUA_CALIENTE"];
                  if (list.length > 1) deleteAPSegment(idx);
                }}
                emptyMessage="No hay tramos registrados."
                rowClassName={(row) =>
                  row.status === "FALLA" ? "bg-red-50" : ""
                }
              />
            </div>
          </div>
        ) : (
          <div className="lg:col-span-12 space-y-6">
            <div className="bg-surface border border-default rounded-xl p-2 md:p-3 shadow-card overflow-x-auto">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-subtle">
                <h3 className="text-xs font-black text-primary uppercase tracking-wide">
                  Cámaras de Inspección — Alcantarillado
                </h3>
                <button
                  onClick={() =>
                    setSewerCamaras((prev) => [...prev, buildDefaultCamara()])
                  }
                  className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md"
                >
                  <Plus size={12} /> Agregar Cámara
                </button>
              </div>
              <EnterpriseDataGrid
                columns={sewerCamarasColumns}
                data={sewerCamarasData}
                onChange={handleSewerCamarasChange}
                onDeleteRow={(idx) => {
                  if (sewerCamaras.length > 1)
                    setSewerCamaras((prev) => prev.filter((_, i) => i !== idx));
                }}
                emptyMessage="No hay cámaras registradas."
              />
            </div>
          </div>
        )}
      </div>

      {/* PLANILLA TÉCNICA NORMATIVA */}
      <div className="mt-8">
        <PlanillaTecnica
          titulo="Memoria de Cálculo Sanitaria"
          especialidad="sanitario"
          normativa="DS N°50 RIDAA"
          proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
        >
          <TablaResultados
            titulo="Resultados de Validación Normativa"
            resultados={(() => {
              const maxVel =
                globalResultFria.segmentsAudit.length > 0
                  ? Math.max(
                      ...globalResultFria.segmentsAudit.map(
                        (s) => s.velocidadMs,
                      ),
                    )
                  : 0;
              return [
                {
                  descripcion: "Velocidad Máxima Interior",
                  valorCalculado: maxVel > 0 ? maxVel.toFixed(2) : "Pendiente",
                  unidad: "m/s",
                  limiteNormativo: "≤ 2.5 m/s",
                  cumple: maxVel <= 2.5,
                  normativa: "DS N°50",
                },
                {
                  descripcion: "Total UEH (Agua Fría)",
                  valorCalculado: String(globalResultFria.totalUeh),
                  unidad: "UEH",
                  limiteNormativo: "N/A",
                  cumple: true,
                  normativa: "DS N°50",
                },
                {
                  descripcion:
                    "Caudal Máximo Probable (QMP) — Fórmula cinética",
                  valorCalculado:
                    globalResultFria.maxQmpLmin?.toFixed(2) ?? "Pendiente",
                  unidad: "L/min",
                  limiteNormativo: "N/A",
                  cumple: true,
                  normativa: "DS N°50",
                },
                ...(qmpExcepcionFria
                  ? [
                      {
                        descripcion: qmpExcepcionFria.descripcionRegla,
                        valorCalculado: qmpExcepcionFria.qmpLmin.toFixed(2),
                        unidad: "L/min",
                        limiteNormativo: "NCh2485 Art.5.2.1",
                        cumple: true,
                        normativa: "NCh2485",
                      },
                    ]
                  : []),
              ];
            })()}
          />

          {/* Botones de Exportación */}
          {/* Botones de Exportación Removidos para forzar el uso del generador oficial superior */}
        </PlanillaTecnica>
      </div>
    </div>
  );
}
