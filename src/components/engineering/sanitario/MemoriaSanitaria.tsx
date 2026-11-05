"use client";
import { formatFechaConOpciones } from "@/lib/formato";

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
import { toast } from "sonner";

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
import VerificacionRIDAA from "./VerificacionRIDAA";
import {
  calcularCuadroDesdeEstado,
  normalizarEstadoCuadro,
  type ChequeoRIDAA,
  type EstadoCuadroTramos,
} from "@/lib/sanitario/ridaa";
import type { SanitarioMemoPayload } from "@/lib/services/pdf/generators/SanitarioMemoGenerator";
import type {
  RedAPResult,
  TramoAPResult,
  TramoAlcantarillado,
  CamaraCI,
  QMPResult,
  MaterialTuberia,
} from "@/lib/domain/sanitary/types";
import {
  calculateCotasCI,
  auditTramosSewer,
} from "@/lib/domain/sanitary/validators";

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
import AvisoMotorObsoleto from "@/components/engineering/AvisoMotorObsoleto";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  completarFaltantesSanitario,
  confirmarPropuestaSanitario,
  contarPropuestosSanitario,
  proponerSegmentosFaltantes,
} from "@/lib/sanitario/propuestaRed";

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
    longitudCm: 0,
    material: "PVC",
  };
}

function buildDefaultCamara(): CamaraSewer {
  return {
    id: uid(),
    nombre: "CI-1",
    longitudM: 0,
    pendientePercent: 0,
    cotaTerreno: 0,
    diametroMm: 110,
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
      AGUA_FRIA: [],
      AGUA_CALIENTE: [],
      ALCANTARILLADO: [], // compat legado — el alcantarillado usa estado especializado
    },
    fittingsMap: {},
    sewerCamaras: [],
    sewerTramos: [],
    designParams: {
      tipoEdificacion: "",
      personas: 0,
      dotacion: 0,
    },
    sewerCotaInicial: 0,
  };
}

export default function MemoriaSanitaria({
  projectId,
  initialNetwork = "AGUA_FRIA",
  onConteoChange,
  plantillaId = null,
  vista = "completo",
}: {
  projectId?: string;
  initialNetwork?: SanitaryNetworkType;
  onConteoChange?: (
    artefactosAgua: number,
    tramosAlcantarillado: number,
    propuestos?: number,
  ) => void;
  /** Plantilla elegida en el flujo; habilita «Artefactos típicos». */
  plantillaId?: string | null;
  /** «flujo» oculta el marco de página: el paso guiado ya trae encabezado. */
  vista?: "completo" | "flujo";
}) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_sanitary_v2";
  const isToolMode = !projectId;
  const esFlujo = vista === "flujo";

  const [projectName, setProjectName] = useState(
    "SALA DE INGENIERÍA SANITARIA",
  );
  const [showPreview, setShowPreview] = useState(false);
  const [activeNetwork, setActiveNetwork] =
    useState<SanitaryNetworkType>(initialNetwork);

  // ── Persistencia — Firestore vía estadoHerramientaService ──────────────────
  const { estado, setEstado, cargando, guardando, version, metadata } =
    useEstadoHerramienta<SanitarioProyectoEstado>(
      projectId ?? null,
      "sanitario-proyecto",
      construirEstadoInicial(),
    );
  const {
    networks,
    fittingsMap,
    sewerCamaras,
    sewerTramos,
    designParams,
    sewerCotaInicial,
  } = estado;

  useEffect(() => {
    if (onConteoChange) {
      const artCount =
        (networks.AGUA_FRIA?.length || 0) +
        (networks.AGUA_CALIENTE?.length || 0);
      // La UI captura cámaras de inspección; los tramos entre cámaras
      // consecutivas se derivan igual que en el payload de la memoria.
      const sewerCount =
        sewerTramos?.length > 0
          ? sewerTramos.length
          : Math.max(0, (sewerCamaras?.length || 0) - 1);
      onConteoChange(
        artCount,
        sewerCount,
        contarPropuestosSanitario(networks.AGUA_FRIA ?? []) +
          contarPropuestosSanitario(networks.AGUA_CALIENTE ?? []),
      );
    }
  }, [networks, sewerTramos, sewerCamaras, onConteoChange]);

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
      const artefactoId =
        SANITARY_ARTIFACTS.find((a) => a.name === row.artefacto)?.id || "wc";
      const cantidad = Number(row.cantidad) || 0;
      const longitudCm = Number(row.longitudCm) || 0;
      const material = (row.material as SanitarySegment["material"]) || "PVC";
      // Editar artefacto, cantidad, largo o material equivale a revisar el tramo.
      const sinCambios =
        !!existing?.propuesta &&
        existing.artefactoId === artefactoId &&
        existing.cantidad === cantidad &&
        existing.longitudCm === longitudCm &&
        existing.material === material;
      const { propuesta: _previa, ...base } = existing ?? ({} as SanitarySegment);
      void _previa;
      return {
        ...base,
        ...(sinCambios ? { propuesta: true } : {}),
        tramo: String(row.tramo ?? ""),
        artefactoId,
        cantidad,
        longitudCm,
        material,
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

  const redActiva = activeNetwork as "AGUA_FRIA" | "AGUA_CALIENTE";
  const propuestosRed = contarPropuestosSanitario(networks[redActiva] ?? []);
  const cargarArtefactosTipicos = () => {
    const nuevos = proponerSegmentosFaltantes({
      plantillaId,
      red: redActiva,
      existentes: networks[redActiva] ?? [],
      catalogo: SANITARY_ARTIFACTS,
      nuevoId: uid,
    });
    if (nuevos.length === 0) {
      toast.info("La red ya tiene los artefactos típicos o la plantilla no define un conjunto.");
      return;
    }
    setNetworks((prev) => ({
      ...prev,
      [redActiva]: [...(prev[redActiva] ?? []), ...nuevos],
    }));
    toast.success(`${nuevos.length} tramo(s) propuestos (estimativos): confirma el largo.`);
  };
  const completarFaltantes = () => {
    const { segmentos, completados } = completarFaltantesSanitario(
      networks[redActiva] ?? [],
    );
    if (completados === 0) {
      toast.info("No había campos vacíos.");
      return;
    }
    setNetworks((prev) => ({ ...prev, [redActiva]: segmentos }));
    toast.success(`${completados} campo(s) completados (estimativos).`);
  };
  const confirmarPropuesta = () => {
    setNetworks((prev) => ({
      ...prev,
      [redActiva]: confirmarPropuestaSanitario(prev[redActiva] ?? []),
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
    { key: "longitudCm", label: "Long. (cm)", type: "number", width: "8%" },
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
      label: "L. total (m)",
      type: "number",
      readOnly: true,
      width: "10%",
    },
    {
      key: "diametro",
      label: "Ø (mm)",
      type: "number",
      readOnly: true,
      width: "8%",
    },
    {
      key: "velocidad",
      label: "Vel. (m/s)",
      type: "number",
      readOnly: true,
      width: "8%",
    },
    {
      key: "perdida",
      label: "Pérdida (mca)",
      type: "number",
      readOnly: true,
      width: "8%",
    },
    {
      key: "p_res",
      label: "P. res. (mca)",
      type: "number",
      readOnly: true,
      width: "8%",
    },
    {
      key: "status",
      label: "Estado",
      type: "text",
      readOnly: true,
      width: "8%",
      renderCell: (val) => (
        <div className="flex justify-center items-center w-full h-full font-mono font-bold text-[10px]">
          {val === "CUMPLE" ? (
            <div className="px-2 py-1 bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)] border-2 border-[var(--text-primary)]">
              OK
            </div>
          ) : (
            <div className="px-2 py-1 bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)] border-2 border-[var(--text-primary)]">
              ERR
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
          velocidad: aud?.velocidadMs ? aud.velocidadMs.toFixed(2) : "0.00",
          perdida: aud?.perdidaCargaTramoMca
            ? aud.perdidaCargaTramoMca.toFixed(3)
            : "0.000",
          p_res: aud?.presionResidualMca
            ? aud.presionResidualMca.toFixed(2)
            : "0.00",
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
      pendientePercent: Number(row.pendientePercent) || 0,
      cotaTerreno: Number(row.cotaTerreno) || 0,
      diametroMm: Number(row.diametroMm) || 110,
    }));
    setSewerCamaras(() => newCams);
  };

  const sewerCamarasColumns: DataGridColumn[] = [
    { key: "nombre", label: "Cámara", type: "text", width: "15%" },
    {
      key: "cotaTerreno",
      label: "Cota terreno (m)",
      type: "number",
      width: "20%",
    },
    {
      key: "longitudM",
      label: "L. a siguiente (m)",
      type: "number",
      width: "20%",
    },
    {
      key: "pendientePercent",
      label: "Pendiente (%)",
      type: "number",
      width: "20%",
    },
    {
      key: "diametroMm",
      label: "Ø salida (mm)",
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

  // Chequeos RIDAA que el panel de verificación calcula; se guardan en una
  // referencia (no en estado) para no re-renderizar la memoria completa.
  const chequeosRIDAARef = useRef<ChequeoRIDAA[]>([]);
  // Sólo lectura: el cuadro por tramos se declara en el paso Cálculo.
  const { estado: cuadroGuardado } = useEstadoHerramienta<EstadoCuadroTramos | null>(
    projectId ?? null,
    "cuadro-tramos-agua",
    null,
  );
  const cuadroTramos = useMemo(
    () => calcularCuadroDesdeEstado(normalizarEstadoCuadro(cuadroGuardado)).resultado,
    [cuadroGuardado],
  );
  const alCambiarChequeos = useCallback((c: ChequeoRIDAA[]) => {
    chequeosRIDAARef.current = c;
  }, []);

  const armarPayloadSanitario = useCallback((): SanitarioMemoPayload => {
    const tramosFria: TramoAPResult[] = networks.AGUA_FRIA.map((s, i) => {
      const aud = globalResultFria.segmentsAudit[i];
      const lReal = s.longitudCm / 100;
      const diamInt = aud?.diametroInteriorMm || 15;
      const lEquiv = lReal * 1.5;
      return {
        tramo: {
          id: s.id,
          nombre: s.tramo || `Tramo AP-${i + 1}`,
          longitudM: lReal,
          diametroInteriorMm: diamInt,
          material: (s.material as MaterialTuberia) || "PVC",
          qmpLmin: aud?.qmpLmin ?? 0,
          cotaOrigen: 0,
          cotaDestino: 0,
          esInterior: true,
          fittings: [],
        },
        headLoss: {
          velocidadMs: aud?.velocidadMs ?? 0,
          longitudEfectiva: lEquiv,
          jTuberiaMcaM: 0,
          jTuberia: aud?.perdidaCargaTramoMca ?? 0,
          jSingular: 0,
          hfTotal: aud?.perdidaCargaTramoMca ?? 0,
        },
        presionFinalMca: aud?.presionResidualMca ?? 15,
        isVelocidadOk: (aud?.velocidadMs ?? 0) <= 2.0,
        isPresionOk: (aud?.presionResidualMca ?? 0) >= 4.0,
        isValid: aud?.isValid ?? true,
        warnings: aud?.warnings ?? [],
      };
    });

    const tramosCaliente: TramoAPResult[] = networks.AGUA_CALIENTE.map(
      (s, i) => {
        const aud = globalResultCaliente.segmentsAudit[i];
        const lReal = s.longitudCm / 100;
        const diamInt = aud?.diametroInteriorMm || 15;
        const lEquiv = lReal * 1.5;
        return {
          tramo: {
            id: s.id,
            nombre: `${s.tramo || `Tramo AC-${i + 1}`} (AC)`,
            longitudM: lReal,
            diametroInteriorMm: diamInt,
            material: (s.material as MaterialTuberia) || "Cobre",
            qmpLmin: aud?.qmpLmin ?? 0,
            cotaOrigen: 0,
            cotaDestino: 0,
            esInterior: true,
            fittings: [],
          },
          headLoss: {
            velocidadMs: aud?.velocidadMs ?? 0,
            longitudEfectiva: lEquiv,
            jTuberiaMcaM: 0,
            jTuberia: aud?.perdidaCargaTramoMca ?? 0,
            jSingular: 0,
            hfTotal: aud?.perdidaCargaTramoMca ?? 0,
          },
          presionFinalMca: aud?.presionResidualMca ?? 15,
          isVelocidadOk: (aud?.velocidadMs ?? 0) <= 2.0,
          isPresionOk: (aud?.presionResidualMca ?? 0) >= 4.0,
          isValid: aud?.isValid ?? true,
          warnings: aud?.warnings ?? [],
        };
      },
    );

    const qmpResult: QMPResult = {
      qmp: globalResultFria.maxQmpLmin,
      sumQI: globalResultFria.totalQiLmin,
      formulaQMP: globalResultFria.maxQmpLmin,
      top2QI: globalResultFria.maxQmpLmin,
      excepcion: "FORMULA",
    };

    const redAPResult: RedAPResult = {
      method: "EQUIVALENT_LENGTH",
      qmpResult,
      medidorJmapMm: globalResultFria.medidorSugeridoMm,
      tramoResults: [...tramosFria, ...tramosCaliente],
      isValid: globalResultFria.isValid,
      warnings: globalResultFria.warnings ?? [],
    };

    const camarasCI: CamaraCI[] = sewerCamaras.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      cotaTerreno: c.cotaTerreno,
      pendientePercent: c.pendientePercent,
      longitudM: c.longitudM,
      diametroColectorMm: c.diametroMm || 110,
    }));
    const camaraResults = calculateCotasCI(camarasCI, sewerCotaInicial);

    let tramosSewer: TramoAlcantarillado[] = sewerTramos.map((st) => ({
      id: st.id,
      nombre: `${st.nudoOrigen} - ${st.nudoDestino}`,
      longitudM: st.longitudM,
      pendientePercent: st.pendientePercent,
      diametroMm: st.diametroMm,
      uehAcumuladas:
        st.uehAcumuladas > 0
          ? st.uehAcumuladas
          : globalResultFria.totalUeh || 10,
      cotaTerrenoOrigen: st.cotaTerrenoOrigen,
      cotaTerrenoDestino: st.cotaTerrenoDestino,
    }));

    if (tramosSewer.length === 0 && sewerCamaras.length > 1) {
      tramosSewer = sewerCamaras.slice(0, -1).map((c, i) => {
        const next = sewerCamaras[i + 1];
        return {
          id: `tramo_c_${i}`,
          nombre: `${c.nombre} - ${next.nombre}`,
          longitudM: c.longitudM || 10,
          pendientePercent: c.pendientePercent || 3,
          diametroMm: c.diametroMm || 110,
          uehAcumuladas: globalResultFria.totalUeh || 10,
          cotaTerrenoOrigen: c.cotaTerreno,
          cotaTerrenoDestino: next.cotaTerreno,
        };
      });
    }
    const sewerResults = auditTramosSewer(tramosSewer);

    return {
      projectId: isToolMode ? undefined : effectiveProjectId,
      projectName,
      clientName: "Cliente Proyecto (ObraPro)",
      location: {
        lat: "-33.4569",
        lng: "-70.6483",
        address: "Av. Principal 1234, Santiago",
      },
      date: formatFechaConOpciones(new Date()),
      bomData: bomMaterials,
      method: "EQUIVALENT_LENGTH",
      redAPResult,
      sewerResults,
      camaraResults,
      chequeosRIDAA: chequeosRIDAARef.current,
      cuadroTramos,
    };
  }, [
    cuadroTramos,
    isToolMode,
    effectiveProjectId,
    projectName,
    bomMaterials,
    networks,
    globalResultFria,
    globalResultCaliente,
    sewerCamaras,
    sewerCotaInicial,
    sewerTramos,
  ]);

  const previewPDF = async () => {
    try {
      const { SanitarioMemoGenerator } =
        await import("@/lib/services/pdf/generators/SanitarioMemoGenerator");
      const generator = new SanitarioMemoGenerator();
      const payload = armarPayloadSanitario();
      const doc = generator.generate(payload);
      const blob = await doc.toBlob();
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
      const payload = armarPayloadSanitario();
      const doc = generator.generate(payload);
      await doc.save(
        `Memoria_SANITARIA_RIDAA_${isToolMode ? "TOOL" : effectiveProjectId}.pdf`,
      );
    } catch (err) {
      console.error("Error generando PDF:", err);
    }
  };

  if (cargando)
    return (
      <div className="flex justify-center p-20">
        <Activity className="animate-spin text-[var(--status-success)]" />
      </div>
    );

  const botonFlujo = esFlujo
    ? "border border-[var(--border-default)] shadow-none"
    : "border-2 border-[var(--text-primary)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]";

  return (
    <div
      className={cn(
        esFlujo
          ? "space-y-4"
          : "max-w-7xl mx-auto px-4 @3xl:px-10 py-8 space-y-8",
      )}
    >
      <AvisoMotorObsoleto
        projectId={projectId ?? null}
        herramienta="sanitario-proyecto"
        metadata={metadata}
        correccion="En 0.28.0 se corrigió Hazen-Williams con el diámetro interior real del tubo; los resultados anteriores podían mostrar presiones residuales favorables sin respaldo."
      />
      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <div
        className={cn(
          esFlujo
            ? "border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 @xl:p-4"
            : "border-4 border-[var(--text-primary)] p-4 @xl:p-6 bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)] box-shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]",
        )}
      >
        <div className="flex flex-col @5xl:flex-row items-start @5xl:items-center justify-between gap-4">
          {esFlujo ? (
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)]">
                RIDAA — Instalaciones Sanitarias
              </p>
              <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                Parámetros, tramos y verificación de la red sanitaria
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Agua potable, agua caliente y alcantarillado. El encabezado del
                paso ya identifica la especialidad.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-start gap-4 min-w-0">
              {!isToolMode && (
                <button
                  onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                  className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors font-mono font-black text-xs uppercase tracking-widest shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                >
                  <ChevronLeft size={16} /> Volver
                </button>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 shrink-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    <Droplets size={20} className="text-[var(--text-primary)]" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-black text-[var(--text-primary)] uppercase tracking-[0.2em] bg-[var(--bg-surface)] px-2 border-2 border-[var(--text-primary)]">
                      RIDAA — Instalaciones Sanitarias
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-[var(--text-primary)] font-mono font-bold min-w-0 break-words">
                        {projectName}
                      </span>
                    </div>
                  </div>
                </div>
                <h1 className="text-2xl @md:text-3xl font-black uppercase tracking-tighter mt-2 text-[var(--text-primary)] break-words">
                  Memoria de Cálculo Sanitaria
                </h1>
                <p className="text-sm font-mono font-bold uppercase mt-1 text-[var(--text-primary)]">
                  Agua Potable y Alcantarillado
                </p>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2 shrink-0 font-mono">
            <button
              onClick={() =>
                setEstado((prev) => ({ ...prev }), "Guardado manual")
              }
              className={cn(
                "flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] text-xs font-bold uppercase hover:bg-[var(--bg-base)] transition-colors",
                botonFlujo,
              )}
            >
              <Database size={16} />
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button
              onClick={previewPDF}
              className={cn(
                "flex items-center gap-2 px-5 py-2 bg-[var(--primary)] text-[var(--bg-surface)] text-xs font-black uppercase hover:bg-[var(--status-warning)] transition-colors",
                botonFlujo,
              )}
            >
              <Eye size={16} /> PDF
            </button>
            {!isToolMode && !esFlujo && (
              <button
                onClick={() =>
                  router.push(
                    `/dashboard/proyectos/${projectId}/presupuesto/apu`,
                  )
                }
                className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] text-[var(--status-info)] border-2 border-[var(--text-primary)] text-xs font-bold uppercase hover:bg-[var(--bg-base)] transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                title="Ir al APU para costear materiales sanitarios"
              >
                <Activity size={16} /> → APU
              </button>
            )}
            <button
              onClick={() => {
                if (confirm("¿Limpiar todos los tramos?")) {
                  setEstado(construirEstadoInicial(), "Limpieza de tramos");
                }
              }}
              className={cn(
                "flex items-center gap-2 px-4 py-2 bg-[var(--status-error)] text-[var(--bg-surface)] text-xs font-bold uppercase hover:brightness-110 transition-colors",
                botonFlujo,
              )}
            >
              <X size={16} /> Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* METADATA BLOCK (sólo vista completa) */}
      {!esFlujo && (
        <div className="grid grid-cols-1 @3xl:grid-cols-3 gap-6">
          <div className="min-w-0 border-4 border-[var(--text-primary)] p-4 bg-[var(--bg-elevated)] shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <span className="block text-[10px] font-mono font-black uppercase text-[var(--text-muted)] mb-1">
              Presión Matriz / Red
            </span>
            <span className="block text-2xl font-black break-words">
              15.00 m.c.a.
            </span>
          </div>
          <div className="min-w-0 border-4 border-[var(--text-primary)] p-4 bg-[var(--bg-elevated)] shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <span className="block text-[10px] font-mono font-black uppercase text-[var(--text-muted)] mb-1">
              Ecuación Fricción Activa
            </span>
            <span className="block text-2xl font-black break-words text-[var(--status-info)]">
              FAIR-WHIPPLE
            </span>
          </div>
          <div className="min-w-0 border-4 border-[var(--text-primary)] p-4 bg-[var(--bg-elevated)] shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <span className="block text-[10px] font-mono font-black uppercase text-[var(--text-muted)] mb-1">
              Cálculo Caudales
            </span>
            <span className="block text-2xl font-black break-words text-[var(--status-success)]">
              NCh 2485 + RIDAA
            </span>
          </div>
        </div>
      )}

      {/* DESIGN PARAMS PANEL: en el flujo los consume el paso «Datos» */}
      {!esFlujo && (
        <div className="bg-[var(--bg-surface)] p-4 @xl:p-6 border-4 border-[var(--text-primary)] shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <h3 className="text-sm font-black uppercase text-[var(--text-primary)] mb-4 flex items-center gap-2 border-b-2 border-[var(--text-primary)] pb-2">
            <Layout size={18} /> Parámetros de Diseño RIDAA
          </h3>
          <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase text-muted">
              Tipo de Edificación
            </label>
            <select
              className="w-full bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-3 text-sm font-mono font-bold rounded-none focus:outline-none focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]"
              value={designParams.tipoEdificacion}
              onChange={(e) => handleEdificacionChange(e.target.value)}
            >
              <option value="">Seleccionar tipo de edificación</option>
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
              className="w-full bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-3 text-sm font-mono font-bold rounded-none focus:outline-none focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]"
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
            <label className="text-[10px] font-mono font-bold uppercase text-muted">
              Dotación (L/hab/día)
            </label>
            <input
              type="number"
              className="w-full bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-3 text-sm font-mono font-bold rounded-none focus:outline-none focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]"
              value={designParams.dotacion}
              onChange={(e) =>
                setDesignParams((prev) => ({
                  ...prev,
                  dotacion: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="min-w-0 p-4 bg-[var(--text-primary)] border-2 border-[var(--text-primary)] flex flex-col justify-center">
            <p className="text-[10px] font-mono font-black uppercase text-[var(--status-warning)]">
              Consumo Diario Total
            </p>
            <p className="text-3xl font-black text-[var(--bg-surface)] break-all">
              {consumoDiarioTotal > 0 ? consumoDiarioTotal.toLocaleString("es-CL") : "—"}{" "}
              <span className="text-sm font-mono text-[var(--text-muted)]">
                L/día
              </span>
            </p>
          </div>
        </div>
      </div>
      )}

      {/* TABS */}
      <div
        className={cn(
          "flex gap-0 w-fit max-w-full overflow-x-auto bg-[var(--bg-base)] font-mono",
          esFlujo
            ? "mb-4 border border-[var(--border-default)]"
            : "mb-6 border-4 border-[var(--text-primary)] box-shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]",
        )}
      >
        {(
          [
            "AGUA_FRIA",
            "AGUA_CALIENTE",
            "ALCANTARILLADO",
          ] as SanitaryNetworkType[]
        ).map((t, index) => (
          <button
            key={t}
            onClick={() => setActiveNetwork(t)}
            className={cn(
              "shrink-0 whitespace-nowrap px-4 @md:px-6 py-3 text-[11px] font-black uppercase transition-all",
              index !== 2 && "border-r-4 border-[var(--text-primary)]",
              t === activeNetwork
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                : "bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)]",
            )}
          >
            {t.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono">
        {activeNetwork !== "ALCANTARILLADO" ? (
          <div className="lg:col-span-12 space-y-6">
            <div
              className={cn(
                "bg-[var(--bg-surface)] overflow-x-auto",
                esFlujo
                  ? "border border-[var(--border-default)] p-3 md:p-4"
                  : "border-4 border-[var(--text-primary)] p-4 md:p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b-2 border-[var(--text-primary)]">
                <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wide">
                  Tramos — {activeNetwork.replace("_", " ")}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {plantillaId && (
                    <B2BButton
                      variant="outline"
                      tamano="sm"
                      icon={Database}
                      onClick={cargarArtefactosTipicos}
                    >
                      Artefactos típicos
                    </B2BButton>
                  )}
                  <B2BButton
                    variant="outline"
                    tamano="sm"
                    icon={CheckCircle2}
                    onClick={completarFaltantes}
                  >
                    Completar faltantes
                  </B2BButton>
                  {propuestosRed > 0 && (
                    <B2BButton
                      variant="outline"
                      tamano="sm"
                      icon={CheckCircle2}
                      onClick={confirmarPropuesta}
                    >
                      Confirmar propuesta ({propuestosRed})
                    </B2BButton>
                  )}
                                  <button
                  onClick={addAPSegment}
                  className="flex items-center gap-2 px-4 py-2 bg-[var(--text-primary)] text-[var(--bg-surface)] text-[10px] font-black uppercase hover:brightness-110 transition-colors border-2 border-[var(--text-primary)]"
                >
                  <Plus size={14} /> Agregar Tramo
                </button>
                </div>
              </div>
              {propuestosRed > 0 && (
                <p className="mb-4 border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 text-[10px] normal-case tracking-normal text-[var(--text-secondary)]">
                  <strong className="uppercase text-[var(--text-primary)]">Estimativo</strong>
                  {" · "}
                  {propuestosRed} tramo(s) con largo propuesto por el sistema. No
                  es resultado de cálculo ni exigencia del RIDAA: corrígelo con el
                  plano y confirma.
                </p>
              )}
              <div className="border-2 border-[var(--text-primary)] overflow-x-auto">
                <div className="min-w-[1100px]">
                  <EnterpriseDataGrid
                    columns={apColumns}
                    data={apData}
                    onChange={handleAPChange}
                    onDeleteRow={(idx) => {
                      deleteAPSegment(idx);
                    }}
                    emptyMessage="No hay tramos registrados."
                    rowClassName={(row) =>
                      row.status === "FALLA"
                        ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)]"
                        : ""
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-12 space-y-6">
            <div className="bg-surface border border-default rounded-xl p-2 md:p-3 shadow-card overflow-x-auto">
              <div className="flex flex-wrap items-end gap-3 mb-5 pb-4 border-b border-subtle">
                <h3 className="text-xs font-black text-primary uppercase tracking-wide">
                  Cámaras de Inspección — Alcantarillado
                </h3>
                <label className="flex flex-col gap-1">
                  <span className="text-[9px] font-bold uppercase text-[var(--text-muted)]">
                    Cota de inicio (m)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={sewerCotaInicial > 0 ? sewerCotaInicial : ""}
                    onChange={(e) =>
                      setEstado((prev) => ({
                        ...prev,
                        sewerCotaInicial: Number(e.target.value) || 0,
                      }))
                    }
                    placeholder="Sin registro"
                    className="w-32 border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
                <button
                  onClick={() =>
                    setSewerCamaras((prev) => [...prev, buildDefaultCamara()])
                  }
                  className="ml-auto flex items-center gap-2 px-4 py-2.5 bg-[var(--status-success)] text-[var(--bg-surface)] rounded-xl text-[9.5px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md"
                >
                  <Plus size={12} /> Agregar Cámara
                </button>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[640px]">
                  <EnterpriseDataGrid
                    columns={sewerCamarasColumns}
                    data={sewerCamarasData}
                    onChange={handleSewerCamarasChange}
                    onDeleteRow={(idx) => {
                      setSewerCamaras((prev) =>
                        prev.filter((_, i) => i !== idx),
                      );
                    }}
                    emptyMessage="No hay cámaras registradas."
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* VERIFICACIÓN RIDAA: se revisa en el paso Revisión del flujo */}
      {!esFlujo && (
        <>
          <div className="mt-8">
            <VerificacionRIDAA
          projectId={projectId}
          onChequeos={alCambiarChequeos}
          artefactos={networks.AGUA_FRIA.map((s) => ({
            id: s.artefactoId,
            cantidad: s.cantidad,
          }))}
          consumoDiarioM3={consumoDiarioTotal / 1000}
          tramosAlcantarillado={estado.sewerTramos}
          camaras={sewerCamaras.map((c) => ({
            nombre: c.nombre,
            longitudM: c.longitudM,
            diametroMm: c.diametroMm ?? 110,
          }))}
        />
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
        </>
      )}
    </div>
  );
}
