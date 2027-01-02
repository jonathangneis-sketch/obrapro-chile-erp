"use client";
import { AvisoPlanillaCelular } from "@/components/ui/AvisoPlanillaCelular";
import { formatFechaConOpciones } from "@/lib/formato";

import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
  Database,
  MapPin,
  ShieldAlert,
  Home,
} from "lucide-react";
import {
  LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII,
  type GasType,
  type GasFittings,
} from "@/lib/engines/gas";
import type {
  GasTramoDomainInput,
  MetodoFittings,
  TipoInstalacionGLP,
  ArtefactoGas,
  GasNetworkResult,
  ArtefactoTipoAInput,
  ArtefactoTipoAResult,
} from "@/lib/domain/gas/types";
import {
  auditGasNetwork,
  getTempDiseno,
  auditArtefactoTipoA,
} from "@/lib/domain/gas/validators";
import EnterpriseDataGrid, {
  DataGridColumn,
} from "@/components/ui/EnterpriseDataGrid";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { cn } from "@/lib/utils";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";
import { exportarMemoriaPDF } from "@/lib/export/exportPDF";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import type { MemoriaExplicativa } from "@/lib/memoria-template";
import { projectService } from "@/lib/services/projectService";
import { BOMService } from "@/lib/services/bomService";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import AvisoMotorObsoleto from "@/components/engineering/AvisoMotorObsoleto";
import { IsometricoGas } from "./IsometricoGas";
import VerificacionDS66 from "./VerificacionDS66";
import DimensionamientoGLP from "./DimensionamientoGLP";
import type { ResumenEquipoGLP } from "@/lib/gas/ds66";
import { leerRedGasGuardada } from "@/lib/gas/estadoRedGas";
import {
  completarFaltantesGas,
  confirmarPropuestaGas,
  contarPropuestosGas,
  proponerTramosFaltantes,
} from "@/lib/gas/propuestaRed";

// ── Artefactos de referencia ──────────────────────────────────────────────────

export const GAS_ARTIFACTS = [
  {
    id: "cocina_4",
    name: "Cocina 4 Platos",
    powerKw: 10,
    caudalGLP: 0.39,
    caudalGN: 1.05,
  },
  {
    id: "calefon_11",
    name: "Calefón 11L",
    powerKw: 20,
    caudalGLP: 0.78,
    caudalGN: 2.09,
  },
  {
    id: "calefon_15",
    name: "Calefón 15L",
    powerKw: 26,
    caudalGLP: 1.01,
    caudalGN: 2.72,
  },
  {
    id: "caldera_mural",
    name: "Caldera Mural 24kW",
    powerKw: 24,
    caudalGLP: 0.94,
    caudalGN: 2.51,
  },
  {
    id: "calefactor",
    name: "Calefactor Ambiental",
    powerKw: 5,
    caudalGLP: 0.19,
    caudalGN: 0.52,
  },
  {
    id: "secadora",
    name: "Secadora Gas",
    powerKw: 4,
    caudalGLP: 0.16,
    caudalGN: 0.42,
  },
];

const GAS_NAMES: Record<GasType, string> = {
  GLP: "Gas Licuado de Petróleo (GLP)",
  GN: "Gas Natural (GN)",
  GC: "Gas de Ciudad (GC)",
};

const MATERIAL_OPTIONS: GasTramoDomainInput["material"][] = [
  "Cobre Tipo L",
  "Cobre Tipo K",
  "Acero Sch 40",
  "PE SDR 11",
];

const TIPO_INST_OPTIONS: { value: TipoInstalacionGLP; label: string }[] = [
  { value: "CILINDROS_45KG", label: "Cilindros 45 kg" },
  { value: "TANQUE_120KG", label: "Estanque 120 kg" },
  { value: "TANQUE_500KG", label: "Estanque 500 kg" },
  { value: "TANQUE_1000KG", label: "Estanque 1,000 kg" },
];

const DEFAULT_FITTINGS: GasFittings = {
  codos90: 0,
  codos45: 0,
  teesFlujoDirecto: 0,
  teesFlujoDerivado: 0,
  llavesPaso: 0,
};

// ── ID generator ──────────────────────────────────────────────────────────────

let _ctr = 0;
function uid(): string {
  return `gas_${++_ctr}`;
}

// ── Estado ────────────────────────────────────────────────────────────────────

interface TipoAItemInput {
  estipoA: boolean;
  volumenM3: number;
  celosiaCm2: number;
  tipoVent: ArtefactoTipoAInput["tipoVentilacion"];
}

interface GasProyectoEstado {
  tramos: GasTramoDomainInput[];
  gasType: GasType;
  comuna: string;
  metodoFittings: MetodoFittings;
  tipoInstalacionGLP: TipoInstalacionGLP;
  tipoAData?: Record<string, TipoAItemInput>; // keyed by tramo.id
}

function construirEstadoInicial(): GasProyectoEstado {
  return {
    tramos: [],
    gasType: "GLP",
    comuna: "",
    metodoFittings: "TABLA_IX",
    tipoInstalacionGLP: "CILINDROS_45KG",
    tipoAData: {},
  };
}

function defaultTipoAItem(): TipoAItemInput {
  return { estipoA: false, volumenM3: 0, celosiaCm2: 0, tipoVent: "DIRECTA" };
}

/** Migra formato legado { segments[] } → nuevo { tramos[] }. Sin efectos secundarios. */
function normalizeEstado(raw: unknown): GasProyectoEstado {
  const r = (raw ?? {}) as Record<string, unknown>;
  const red = leerRedGasGuardada(raw);
  const conTramos = Array.isArray(r.tramos) && r.tramos.length > 0;
  const gasGuardado: GasType =
    red?.gasType ??
    (r.gasType === "GN" ? "GN" : r.gasType === "GC" ? "GC" : "GLP");
  const metodoGuardado: MetodoFittings =
    red?.metodoFittings ??
    (r.metodoFittings === "FACTOR_20PCT"
      ? "FACTOR_20PCT"
      : r.metodoFittings === "LONGITUD_REAL"
        ? "LONGITUD_REAL"
        : "TABLA_IX");
  return {
    // Sin tramos se conservan los parámetros elegidos (comuna, gas, método):
    // antes se perdían porque el normalizador devolvía el estado inicial.
    tramos: red?.tramos ?? [],
    gasType: gasGuardado,
    comuna:
      red?.comuna ?? (typeof r.comuna === "string" ? r.comuna : ""),
    metodoFittings: metodoGuardado,
    tipoInstalacionGLP:
      (conTramos && (r.tipoInstalacionGLP as TipoInstalacionGLP)) ||
      "CILINDROS_45KG",
    // Antes se perdía al normalizar: cada edición de un artefacto tipo A
    // borraba las anteriores.
    tipoAData:
      typeof r.tipoAData === "object" && r.tipoAData !== null
        ? (r.tipoAData as Record<string, TipoAItemInput>)
        : {},
  };
}

/** Construye ArtefactoGas[] desde tramos (para QMS y batería DDD). */
export function deriveArtefactos(
  tramos: GasTramoDomainInput[],
  gasType: GasType,
): ArtefactoGas[] {
  const pci = gasType === "GLP" ? 25.86 : gasType === "GN" ? 9.556 : 13.89;
  return tramos
    .filter((t) => t.caudalM3h > 0)
    .map((t, i) => {
      const art = GAS_ARTIFACTS.find((a) => a.name === t.artefacto);
      return {
        id: `a${i + 1}`,
        nombre: t.artefacto || `Punto ${i + 1}`,
        potenciaKw: art?.powerKw ?? t.caudalM3h * pci,
        caudalM3h: t.caudalM3h,
      };
    });
}

/** Nodos del tramo nuevo: sigue desde el «hasta» del último tramo. */
function nodosSiguienteTramo(prev: GasTramoDomainInput[]): {
  desde: string;
  hasta: string;
} {
  const usados = prev
    .flatMap((t) => [t.desde, t.hasta])
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n));
  const siguiente = usados.length ? Math.max(...usados) + 1 : 2;
  const ultimo = prev[prev.length - 1]?.hasta?.trim();
  return {
    desde: ultimo || String(Math.max(1, siguiente - 1)),
    hasta: String(siguiente),
  };
}

/** Conclusión de la memoria: nunca «cumple» mientras la Tabla VIII esté sin contrastar. */
function conclusionPerdidaGas(r: GasNetworkResult): string {
  const recorrido = r.recorridoCritico
    ? ` (recorrido ${r.recorridoCritico.nodos.join("→")})`
    : r.modoAcumulacion === "serie" && r.tramoResults.length > 1
      ? " (tramos sumados en serie: sin nodos desde/hasta)"
      : "";
  const dp = `ΔP del recorrido crítico${recorrido}: ${r.deltaPTotalPa.toFixed(1)} Pa`;
  if (!r.isValid)
    return `${dp}, sobre la referencia de ${r.deltaPMaxPermitidoPa} Pa. Redimensionar antes del ingreso a SEC.`;
  return LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII
    ? `La instalación cumple DS N°66 (Renouard BP). ${dp} ≤ ${r.deltaPMaxPermitidoPa} Pa.`
    : `${dp} ≤ ${r.deltaPMaxPermitidoPa} Pa de referencia. Verificar: la pérdida admisible (Tabla VIII) no está contrastada con el Diario Oficial del 19-07-2007. Renouard BP es una fórmula de uso habitual; el DS N°66 remite a f.1/f.2.`;
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function MemoriaGas({
  projectId,
  onConteoChange,
  plantillaId = null,
  vista = "completo",
}: {
  projectId?: string;
  onConteoChange?: (artefactos: number, tramos: number, propuestos?: number) => void;
  /** Plantilla elegida en el flujo; habilita «Red típica». */
  plantillaId?: string | null;
  /** «flujo» oculta el marco de página: el paso guiado ya trae encabezado. */
  vista?: "completo" | "flujo";
}) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_gas_ddd";
  const isToolMode = !projectId;
  const esFlujo = vista === "flujo";

  const [projectName, setProjectName] = useState("PROYECTO DESCONOCIDO");
  const [isSaving, setIsSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState<
    "IDLE" | "SAVING" | "SUCCESS" | "ERROR"
  >("IDLE");
  const [isoUri, setIsoUri] = useState("");
  const [resumenGLP, setResumenGLP] = useState<ResumenEquipoGLP | null>(null);
  const [confirmarLimpiar, setConfirmarLimpiar] = useState(false);

  // ── Persistencia Firestore ────────────────────────────────────────────────
  const {
    estado: rawEstado,
    setEstado,
    cargando,
    version,
    metadata,
  } = useEstadoHerramienta<GasProyectoEstado>(
    projectId ?? null,
    "gas-proyecto",
    construirEstadoInicial(),
  );

  const estado = useMemo(() => normalizeEstado(rawEstado), [rawEstado]);

  useEffect(() => {
    if (onConteoChange) {
      const artCount = deriveArtefactos(estado.tramos, estado.gasType).length;
      onConteoChange(
        artCount,
        estado.tramos.length,
        contarPropuestosGas(estado.tramos),
      );
    }
  }, [estado.tramos, estado.gasType, onConteoChange]);
  const {
    tramos,
    gasType,
    comuna,
    metodoFittings,
    tipoInstalacionGLP,
    tipoAData = {},
  } = estado;

  const patchEstado = useCallback(
    (patch: Partial<GasProyectoEstado>) =>
      setEstado((prev) => ({ ...normalizeEstado(prev), ...patch })),
    [setEstado],
  );
  const setTramos = useCallback(
    (
      fn:
        | GasTramoDomainInput[]
        | ((p: GasTramoDomainInput[]) => GasTramoDomainInput[]),
    ) =>
      setEstado((prev) => {
        const norm = normalizeEstado(prev);
        return {
          ...norm,
          tramos: typeof fn === "function" ? fn(norm.tramos) : fn,
        };
      }),
    [setEstado],
  );

  const patchTipoA = useCallback(
    (tramoId: string, patch: Partial<TipoAItemInput>) =>
      setEstado((prev) => {
        const norm = normalizeEstado(prev);
        const prev_ = norm.tipoAData?.[tramoId] ?? defaultTipoAItem();
        return {
          ...norm,
          tipoAData: {
            ...(norm.tipoAData ?? {}),
            [tramoId]: { ...prev_, ...patch },
          },
        };
      }),
    [setEstado],
  );

  // ── Migración localStorage legado ────────────────────────────────────────
  const migDone = useRef(false);
  useEffect(() => {
    if (cargando || migDone.current || version !== 0) return;
    migDone.current = true;
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      const leg = raw ? JSON.parse(raw)?.gas_v3 : null;
      if (leg && Array.isArray(leg.segments) && leg.segments.length > 0)
        setEstado(normalizeEstado(leg), "Migración localStorage → DDD");
    } catch {
      /* legado ilegible */
    }
  }, [cargando, version, effectiveProjectId, setEstado]);

  // ── Nombre del proyecto ──────────────────────────────────────────────────
  useEffect(() => {
    if (isToolMode) return;
    let cancelled = false;
    projectService.getProjectDetails(effectiveProjectId).then((p) => {
      if (cancelled || !p) return;
      const d = p as { nombre?: string; especialidades?: string[] };
      setProjectName(d.nombre || "PROYECTO DESCONOCIDO");
      const specs = Array.isArray(d.especialidades) ? d.especialidades : [];
      if (!specs.includes("Gas"))
        projectService
          .saveProjectDetails(effectiveProjectId, {
            especialidades: [...specs, "Gas"],
          })
          .catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [isToolMode, effectiveProjectId]);

  // ── Motor DDD — Renouard BP DS N°66 ─────────────────────────────────────
  const tempDiseno = useMemo(() => getTempDiseno(comuna), [comuna]);
  const artefactos = useMemo(
    () => deriveArtefactos(tramos, gasType),
    [tramos, gasType],
  );

  const resultado = useMemo<GasNetworkResult | null>(() => {
    if (tramos.length === 0) return null;
    return auditGasNetwork(
      tramos,
      gasType,
      tempDiseno,
      metodoFittings,
      artefactos,
    );
  }, [tramos, gasType, tempDiseno, metodoFittings, artefactos]);

  const maxVelocidad = useMemo(
    () =>
      resultado
        ? Math.max(...resultado.tramoResults.map((r) => r.velocidadMs), 0)
        : 0,
    [resultado],
  );

  const bomMaterials = useMemo(
    () =>
      BOMService.extractFromGasDDD(
        tramos,
        gasType,
        gasType === "GLP" && tipoInstalacionGLP === "CILINDROS_45KG"
          ? resumenGLP
          : null,
      ),
    [tramos, gasType, tipoInstalacionGLP, resumenGLP],
  );

  // ── Auditoría Tipo A — DS N°66 Art. 61-63 ───────────────────────────────
  const tipoAResultados = useMemo((): Array<{
    tramo: GasTramoDomainInput;
    input: TipoAItemInput;
    resultado: ArtefactoTipoAResult;
  }> => {
    return tramos
      .filter((t) => t.artefacto && t.artefacto.trim() !== "")
      .map((t) => {
        const art = GAS_ARTIFACTS.find((a) => a.name === t.artefacto);
        const potenciaKw = art?.powerKw ?? 0;
        const item = tipoAData[t.id] ?? defaultTipoAItem();
        const input: ArtefactoTipoAInput = {
          potenciaKw,
          volumenRecintoM3:
            item.estipoA && item.volumenM3 > 0 ? item.volumenM3 : undefined,
          superficieCelosiaRealCm2:
            item.estipoA && item.celosiaCm2 > 0 ? item.celosiaCm2 : undefined,
          tipoVentilacion: item.tipoVent,
        };
        return { tramo: t, input: item, resultado: auditArtefactoTipoA(input) };
      });
  }, [tramos, tipoAData]);

  // ── Guardar Firestore ────────────────────────────────────────────────────
  const saveToCloud = async () => {
    if (isToolMode) {
      toast.info("Modo herramienta: los datos se guardan solo en local.");
      return;
    }
    try {
      setIsSaving(true);
      setSyncStatus("SAVING");
      await projectService.saveGasData(effectiveProjectId, estado as never);
      setSyncStatus("SUCCESS");
      setTimeout(() => setSyncStatus("IDLE"), 3000);
    } catch {
      setSyncStatus("ERROR");
    } finally {
      setIsSaving(false);
    }
  };

  // ── Acciones tramos ──────────────────────────────────────────────────────
  const addTramo = () => {
    const n = tramos.length + 1;
    setTramos((prev) => [
      ...prev,
      {
        id: uid(),
        nombre: `T-0${n}`,
        ...nodosSiguienteTramo(prev),
        longitudFisicaM: 5,
        diametroInteriorMm: 13.84,
        material: "Cobre Tipo L" as const,
        caudalM3h: 0.39,
        artefacto: "",
        fittings: { ...DEFAULT_FITTINGS, codos90: 1, llavesPaso: 1 },
      },
    ]);
  };

  const propuestos = contarPropuestosGas(tramos);
  const cargarRedTipica = () => {
    const nuevos = proponerTramosFaltantes({
      plantillaId,
      gasType,
      existentes: tramos,
      catalogo: GAS_ARTIFACTS,
      nuevoId: uid,
    });
    if (nuevos.length === 0) {
      toast.info("La red ya tiene los artefactos típicos de la plantilla.");
      return;
    }
    setTramos((prev) => [...prev, ...nuevos]);
    toast.success(
      `${nuevos.length} tramo(s) propuestos (estimativos): confirma largo y diámetro.`,
    );
  };
  const completarFaltantes = () => {
    const { tramos: completos, completados } = completarFaltantesGas(
      tramos,
      gasType,
      GAS_ARTIFACTS,
    );
    if (completados === 0) {
      toast.info("No había campos vacíos.");
      return;
    }
    setTramos(completos);
    toast.success(`${completados} campo(s) completados (estimativos).`);
  };
  const confirmarPropuesta = () => {
    setTramos((prev) => confirmarPropuestaGas(prev));
  };

  const deleteTramo = (idx: number) => {
    setTramos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCircuitsChange = useCallback(
    (newData: unknown[]) => {
      const rows = newData as Record<string, unknown>[];
      setTramos((prev) =>
        rows.map((row) => {
          const existing = prev.find((t) => t.id === row.id);
          const art = GAS_ARTIFACTS.find((a) => a.name === row.artefacto);
          const defaultQ = art
            ? gasType === "GLP"
              ? art.caudalGLP
              : art.caudalGN
            : 0;
          const largo = Number(row.longitudFisicaM) || 0;
          const diametro = Number(row.diametroInteriorMm) || 0;
          const caudal =
            Number(row.caudalM3h) || (existing?.caudalM3h ?? defaultQ);
          const material =
            (row.material as GasTramoDomainInput["material"]) ||
            existing?.material ||
            "Cobre Tipo L";
          // Editar largo, diámetro, caudal o material equivale a revisar el tramo.
          const sinCambios =
            !!existing?.propuesta &&
            existing.longitudFisicaM === largo &&
            existing.diametroInteriorMm === diametro &&
            existing.caudalM3h === caudal &&
            existing.material === material;
          return {
            ...(sinCambios ? { propuesta: true } : {}),
            id: String(row.id || uid()),
            nombre: String(row.nombre || ""),
            longitudFisicaM: Number(row.longitudFisicaM) || 0,
            longitudEquivalenteRealM:
              row.longitudEquivalenteRealM === "" ||
              row.longitudEquivalenteRealM === undefined
                ? existing?.longitudEquivalenteRealM
                : Math.max(0, Number(row.longitudEquivalenteRealM) || 0),
            diametroInteriorMm: Number(row.diametroInteriorMm) || 0,
            caudalM3h:
              Number(row.caudalM3h) || (existing?.caudalM3h ?? defaultQ),
            material:
              (row.material as GasTramoDomainInput["material"]) ||
              existing?.material ||
              "Cobre Tipo L",
            artefacto: String(row.artefacto || ""),
            desde: String(row.desde ?? existing?.desde ?? "").trim(),
            hasta: String(row.hasta ?? existing?.hasta ?? "").trim(),
            fittings: existing?.fittings || { ...DEFAULT_FITTINGS },
          };
        }),
      );
    },
    [setTramos, gasType],
  );

  // ── Grid ─────────────────────────────────────────────────────────────────
  const gridColumns: DataGridColumn[] = [
    { key: "nombre", label: "Tramo", type: "text", width: "13%" },
    { key: "desde", label: "Desde", type: "text", width: "5%" },
    { key: "hasta", label: "Hasta", type: "text", width: "5%" },
    {
      key: "artefacto",
      label: "Artefacto/Destino",
      type: "select",
      options: GAS_ARTIFACTS.map((a) => a.name),
      width: "15%",
    },
    {
      key: "longitudFisicaM",
      label: "L. Fís. (m)",
      type: "number",
      width: "8%",
    },
    {
      key: "longitudEquivalenteRealM",
      label: "L eq real (m)",
      type: "number",
      width: "9%",
    },
    { key: "caudalM3h", label: "Q (m³/h)", type: "number", width: "9%" },
    {
      key: "diametroInteriorMm",
      label: "Ø int. (mm)",
      type: "number",
      width: "9%",
    },
    {
      key: "material",
      label: "Material",
      type: "select",
      options: MATERIAL_OPTIONS,
      width: "11%",
    },
    {
      key: "deltaPPa",
      label: "ΔP (Pa)",
      type: "text",
      readOnly: true,
      width: "9%",
    },
    {
      key: "deltaPAcumPa",
      label: "ΔP recorrido (Pa)",
      type: "text",
      readOnly: true,
      width: "9%",
    },
    {
      key: "status",
      label: "DS66",
      type: "text",
      readOnly: true,
      width: "7%",
      renderCell: (val) => (
        <div className="flex justify-center items-center w-full h-full">
          {val === "CUMPLE" ? (
            <div className="w-6 h-6 rounded-full bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)] flex items-center justify-center">
              <CheckCircle2 size={14} />
            </div>
          ) : val === "VERIFICAR" ? (
            <div className="w-6 h-6 rounded-full bg-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <AlertTriangle size={14} />
            </div>
          ) : (
            <div className="w-6 h-6 rounded-full bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)] flex items-center justify-center">
              <AlertTriangle size={14} />
            </div>
          )}
        </div>
      ),
    },
  ];

  const gridData = useMemo(
    () =>
      tramos.map((t) => {
        // Por id: el motor omite tramos sin longitud, caudal o diámetro y el
        // índice dejaba de coincidir con la fila.
        const res = resultado?.tramoResults.find((r) => r.tramo.id === t.id);
        return {
          id: t.id,
          nombre: t.nombre,
          desde: t.desde ?? "",
          hasta: t.hasta ?? "",
          artefacto: t.artefacto || "",
          longitudFisicaM: t.longitudFisicaM,
          longitudEquivalenteRealM: t.longitudEquivalenteRealM ?? "",
          caudalM3h: t.caudalM3h,
          diametroInteriorMm: t.diametroInteriorMm,
          material: t.material,
          deltaPPa: res ? (res.deltaPMbar * 100).toFixed(1) : "—",
          deltaPAcumPa: res
            ? `${(res.deltaPAcumMbar * 100).toFixed(1)}${res.enRecorridoCritico && resultado?.modoAcumulacion === "recorrido" ? " ●" : ""}`
            : "—",
          // Tabla VIII sin contrastar: bajo la referencia es «verificar», nunca «cumple».
          status: !res
            ? "VERIFICAR"
            : res.warnings.some((w) => !w.startsWith("VERIFICAR_"))
              ? "FALLA"
              : res.isValid && LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII
                ? "CUMPLE"
                : "VERIFICAR",
        };
      }),
    [tramos, resultado],
  );

  // ── PDF (GasMemoGenerator DDD) ───────────────────────────────────────────
  const generatePDF = useCallback(
    async (isPreview: boolean) => {
      if (!resultado) return;
      try {
        const { GasMemoGenerator } =
          await import("@/lib/services/pdf/generators/GasMemoGenerator");
        const gen = new GasMemoGenerator();
        const doc = gen.generate({
          projectId: isToolMode ? undefined : effectiveProjectId,
          projectName,
          clientName: "Cliente (ObraPro)",
          location: {
            lat: "-33.4569",
            lng: "-70.6483",
            address: "Av. Principal 1234, Santiago",
          },
          date: formatFechaConOpciones(new Date()),
          bomData: bomMaterials,
          isometricDataUri: isoUri,
          networkResult: resultado,
          auditResult: null,
          equipoGLP:
            gasType === "GLP" && tipoInstalacionGLP === "CILINDROS_45KG"
              ? resumenGLP
              : null,
        });
        if (isPreview) {
          window.open(URL.createObjectURL(await doc.toBlob()), "_blank");
        } else {
          await doc.save(
            `Calculo-Gas-DS66-${isToolMode ? "TOOL" : effectiveProjectId}.pdf`,
          );
        }
      } catch (err) {
        console.error("Error PDF Gas:", err);
      }
    },
    [
      resultado,
      projectName,
      isToolMode,
      effectiveProjectId,
      bomMaterials,
      isoUri,
      resumenGLP,
      gasType,
      tipoInstalacionGLP,
    ],
  );

  // ── DOCX ─────────────────────────────────────────────────────────────────
  const generateDOCX = useCallback(async () => {
    if (!resultado) return;
    const memoriaData: MemoriaExplicativa = {
      proyecto: {
        nombre: projectName,
        ubicacion: `${comuna}, Chile`,
        propietario: "Propietario del Proyecto",
        proyectista: isToolMode ? "Usuario Local" : "Proyectista ObraPro",
        fecha: formatFechaConOpciones(new Date()),
        revision: "Rev. 1",
      },
      especialidad: "gas",
      normativaAplicable: [
        "DS N°66/2007 SEC",
        "Renouard BP (lineal)",
        "Tabla IX accesorios",
      ],
      descripcionProyecto: `Instalación ${GAS_NAMES[gasType]}. Presión nominal: ${resultado.presionNominalMbar} mbar. ${tramos.length} tramo(s) — Motor DDD Renouard.`,
      parametrosDiseno: {
        "Tipo de Gas": GAS_NAMES[gasType],
        "Presión Nominal": `${resultado.presionNominalMbar} mbar`,
        "ΔP Máximo Permitido": `${resultado.deltaPMaxPermitidoPa} Pa (${resultado.deltaPMaxPermitidoMbar} mbar)`,
        "T° Diseño": `${resultado.temperaturaDisenoCelsius}°C (${comuna})`,
        "Método Accesorios":
          metodoFittings === "TABLA_IX" ? "Tabla IX DS N°66" : "Factor 20%",
        "Número de Tramos": String(tramos.length),
      },
      resultadosCalculo: [
        {
          descripcion: "ΔP del recorrido crítico",
          valor: Number(resultado.deltaPTotalPa.toFixed(1)),
          unidad: "Pa",
          limiteNormativo: `≤ ${resultado.deltaPMaxPermitidoPa} Pa (referencia)`,
          normativa: "DS N°66 45.2.9 d (Tabla VIII, sin contrastar)",
          cumple: resultado.isValid,
          verificar:
            resultado.isValid && !LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII,
        },
        {
          descripcion: "Velocidad máxima en red",
          valor: Number(maxVelocidad.toFixed(2)),
          unidad: "m/s",
          limiteNormativo: "≤ 20 m/s",
          normativa:
            "Resguardo de diseño (DS N°66 45.2.9 d: 40 m/s sobre presión directa)",
          cumple: maxVelocidad <= 20,
        },
      ],
      conclusiones: conclusionPerdidaGas(resultado),
    };
    exportarMemoriaDOCX(
      memoriaData,
      `Memoria-Gas-DS66-${isToolMode ? "TOOL" : effectiveProjectId}`,
    );
  }, [
    resultado,
    gasType,
    tramos,
    comuna,
    metodoFittings,
    isToolMode,
    effectiveProjectId,
    maxVelocidad,
    projectName,
  ]);

  // ── Loading ──────────────────────────────────────────────────────────────
  if (cargando) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-[400px] font-mono text-caption uppercase tracking-widest"
        style={{ color: "var(--primary)" }}
      >
        <Activity className="animate-spin mb-4" size={24} />
        Inicializando Motor Renouard DS N°66 (DDD)...
      </div>
    );
  }

  const isCompliant = resultado?.isValid ?? true;
  const deltaPTotalPa = resultado?.deltaPTotalPa ?? 0;
  const limitePa =
    resultado?.deltaPMaxPermitidoPa ?? (gasType === "GN" ? 120 : 150);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className={esFlujo ? "" : "pb-24"} style={esFlujo ? undefined : { background: "var(--bg-base)" }}>
      <div className={esFlujo ? "mb-4" : "mx-4 mt-4"}>
        <AvisoMotorObsoleto
          projectId={projectId ?? null}
          herramienta="gas-proyecto"
          metadata={metadata}
          correccion="En 0.28.0 se corrigió Renouard BP: las memorias anteriores podían subestimar aproximadamente 11,5 veces la pérdida de carga."
        />
      </div>
      {/* ── HEADER ───────────────────────────────────────────────────────── */}
      <div
        className={cn(
          "relative overflow-hidden border",
          esFlujo ? "mb-4 rounded-none" : "rounded-2xl m-4 md:m-6",
        )}
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border-default)",
          borderTop: "3px solid var(--primary)",
        }}
      >
        <div className="flex flex-col @7xl:flex-row items-start @7xl:items-center justify-between gap-4 p-4 @xl:p-6">
          {/* Título izquierda (en el flujo lo reemplaza el encabezado del paso) */}
          {esFlujo ? (
            <div className="min-w-0">
              <p
                className="font-mono text-caption font-black uppercase tracking-[0.2em]"
                style={{ color: "var(--text-primary)" }}
              >
                Parámetros de la red de gas
              </p>
              <p
                className="mt-2 text-caption"
                style={{ color: "var(--text-secondary)" }}
              >
                Tipo, método de accesorios y comuna que usa el motor Renouard.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-start gap-4 min-w-0">
              {!isToolMode && (
                <button
                  onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                  className="flex items-center gap-2 px-4 py-2 mt-2 text-caption font-black uppercase tracking-widest transition-colors hover:opacity-70"
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-default)",
                    color: "var(--text-muted)",
                  }}
                >
                  <ChevronLeft size={11} /> Volver
                </button>
              )}
              <div className="min-w-0 break-words">
                <p
                  className="text-caption font-black uppercase tracking-[0.3em] mb-2"
                  style={{ color: "var(--primary)" }}
                >
                  DS N°66/2007 SEC · Renouard BP · Motor DDD · {projectName}
                </p>
                <h1
                  className="text-titulo font-black tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  Memoria de Cálculo Gas
                </h1>
                <p
                  className="text-caption mt-2"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Renouard lineal · Tabla IX accesorios · QMS simultáneo · Batería
                  GLP
                </p>
              </div>
            </div>
          )}

          {/* Controles derecha */}
          <div className="flex flex-wrap gap-2 @7xl:shrink-0">
            {/* Tipo gas */}
            <select
              value={gasType}
              onChange={(e) =>
                patchEstado({ gasType: e.target.value as GasType })
              }
              className="rounded-xl px-4 py-2 text-caption font-bold border"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-default)",
                color: "var(--text-primary)",
              }}
            >
              <option value="GLP">GLP</option>
              <option value="GN">Gas Natural</option>
              <option value="GC">Gas Ciudad</option>
            </select>

            {/* Accesorios */}
            <div
              className="flex gap-2 p-0.5 rounded-xl"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
              }}
            >
              {(
                [
                  "TABLA_IX",
                  "FACTOR_20PCT",
                  "LONGITUD_REAL",
                ] as MetodoFittings[]
              ).map((m) => (
                <button
                  key={m}
                  onClick={() => patchEstado({ metodoFittings: m })}
                  className="px-2 py-2 text-caption font-black uppercase tracking-widest transition-colors"
                  style={{
                    background:
                      metodoFittings === m ? "var(--primary)" : "transparent",
                    color:
                      metodoFittings === m
                        ? "var(--bg-surface)"
                        : "var(--text-muted)",
                  }}
                >
                  {m === "TABLA_IX"
                    ? "Tabla IX"
                    : m === "FACTOR_20PCT"
                      ? "+20%"
                      : "L eq real"}
                </button>
              ))}
            </div>

            {/* Tipo instalación GLP */}
            {gasType === "GLP" && (
              <select
                value={tipoInstalacionGLP}
                onChange={(e) =>
                  patchEstado({
                    tipoInstalacionGLP: e.target.value as TipoInstalacionGLP,
                  })
                }
                className="rounded-xl px-4 py-2 text-caption font-bold border"
                style={{
                  background: "var(--bg-elevated)",
                  borderColor: "var(--border-default)",
                  color: "var(--text-primary)",
                }}
              >
                {TIPO_INST_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}

            <DataBridgeButton
              projectId={effectiveProjectId}
              moduleType="gas"
              currentData={bomMaterials}
            />

            <button
              onClick={saveToCloud}
              disabled={isSaving}
              className={cn(
                "flex items-center gap-2 px-4 py-2 border text-caption font-semibold transition-colors",
              )}
              style={
                syncStatus === "SUCCESS"
                  ? {
                      background:
                        "color-mix(in srgb, var(--status-success) 8%, transparent)",
                      borderColor:
                        "color-mix(in srgb, var(--status-success) 35%, transparent)",
                      color: "var(--status-success)",
                    }
                  : syncStatus === "ERROR"
                    ? {
                        background:
                          "color-mix(in srgb, var(--status-error) 8%, transparent)",
                        borderColor:
                          "color-mix(in srgb, var(--status-error) 35%, transparent)",
                        color: "var(--status-error)",
                      }
                    : {
                        background: "var(--bg-elevated)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-secondary)",
                      }
              }
            >
              {syncStatus === "SAVING" ? (
                <Activity
                  size={12}
                  className="animate-spin"
                  style={{ color: "var(--primary)" }}
                />
              ) : syncStatus === "SUCCESS" ? (
                <CheckCircle2
                  size={12}
                  className="text-[var(--status-success)]"
                />
              ) : syncStatus === "ERROR" ? (
                <AlertTriangle
                  size={12}
                  className="text-[var(--status-error)]"
                />
              ) : (
                <Database size={12} style={{ color: "var(--primary)" }} />
              )}
              {syncStatus === "SUCCESS" ? "Guardado" : "Guardar"}
            </button>

            <button
              onClick={() => generatePDF(false)}
              className="flex items-center gap-2 px-4 py-2 text-caption font-black transition-colors"
              style={{
                background: "var(--text-primary)",
                color: "var(--bg-surface)",
              }}
            >
              <FileDown size={12} /> PDF DS66
            </button>

            {!isToolMode && !esFlujo && (
              <button
                onClick={() =>
                  router.push(
                    `/dashboard/proyectos/${projectId}/presupuesto/apu`,
                  )
                }
                className="flex items-center gap-2 px-4 py-2 border text-caption font-semibold transition-colors hover:opacity-80"
                style={{
                  background: "var(--bg-elevated)",
                  borderColor: "var(--primary)",
                  color: "var(--primary)",
                }}
                title="Ir al APU para crear partidas con los materiales de esta instalación"
              >
                <Activity size={12} /> → APU
              </button>
            )}

            <button
              onClick={() => generatePDF(true)}
              className="flex items-center gap-2 px-4 py-2 border text-caption font-semibold transition-colors"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-default)",
                color: "var(--text-secondary)",
              }}
            >
              <Eye size={12} /> Preview
            </button>

            <button
              type="button"
              onClick={() => setConfirmarLimpiar(true)}
              aria-label="Limpiar todos los tramos"
              className="flex items-center justify-center gap-2 px-4 py-2 min-h-9 min-w-9 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-caption font-bold transition-colors"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>

        {/* Banda: comuna + KPIs en vivo */}
        <div
          className="flex items-center gap-4 px-6 pb-4 flex-wrap"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          {/* Comuna */}
          <div className="flex items-center gap-2 pt-4">
            <MapPin size={11} style={{ color: "var(--primary)" }} />
            <span
              className="text-caption font-black uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}
            >
              Comuna:
            </span>
            <input aria-label="Comuna"
              value={comuna}
              onChange={(e) => patchEstado({ comuna: e.target.value })}
              placeholder="Santiago"
              className="rounded-lg px-2 py-0.5 text-caption font-bold border w-32"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
                minHeight: "24px",
              }}
            />
            <span
              className="text-caption font-mono font-bold"
              style={{ color: "var(--primary)" }}
            >
              T°={tempDiseno}°C
            </span>
          </div>

          {/* KPIs live */}
          {resultado && (
            <>
              <span style={{ color: "var(--border-default)" }}>|</span>
              <span
                className="text-caption pt-4"
                style={{ color: "var(--text-muted)" }}
              >
                ΔP:{" "}
                <b
                  className="font-mono"
                  style={{
                    color:
                      isCompliant ? "var(--text-primary)" : "var(--status-error)",
                  }}
                >
                  {deltaPTotalPa.toFixed(1)} Pa
                </b>{" "}
                /{" "}
                <b
                  className="font-mono"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {limitePa} Pa
                </b>
              </span>
              <span
                className="text-caption pt-4"
                style={{ color: "var(--text-muted)" }}
              >
                V.máx:{" "}
                <b
                  className="font-mono"
                  style={{
                    color:
                      maxVelocidad > 20
                        ? "var(--status-error)"
                        : "var(--text-primary)",
                  }}
                >
                  {maxVelocidad.toFixed(2)} m/s
                </b>
              </span>
              {resultado.tramoCriticoId && (
                <span
                  className="text-caption px-2 py-0.5 rounded-full font-black mt-4"
                  style={{
                    background: "rgba(249,115,22,0.12)",
                    color: "var(--primary)",
                  }}
                >
                  {resultado.recorridoCritico
                    ? `RECORRIDO CRÍTICO: ${resultado.recorridoCritico.nodos.join("→")}`
                    : `CRÍTICO: ${resultado.tramoCriticoId}`}
                </span>
              )}
              <span
                className={cn(
                  "text-caption px-2 py-0.5 rounded-full font-black mt-4",
                  isCompliant
                    ? "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)]"
                    : "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)]",
                )}
              >
                {isCompliant
                  ? LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII
                    ? "✓ CUMPLE DS N°66"
                    : "VERIFICAR · TABLA VIII SIN CONTRASTAR"
                  : "✗ SUPERA LA REFERENCIA"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ── Advertencia de Fase Beta ── */}
      <div className={cn("mb-4 p-4 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] flex items-start gap-4", esFlujo ? "" : "mx-4 md:mx-6")}>
        <AlertTriangle
          className="text-[var(--status-warning)] shrink-0 mt-2"
          size={18}
        />
        <div>
          <h4 className="text-caption font-bold text-[var(--status-warning)]">
            Módulo en Fase Beta (Renouard BP)
          </h4>
          <p className="text-caption text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)] leading-relaxed mt-2">
            Los cálculos de pérdida de carga basados en la fórmula de Renouard
            simplificada están en fase de calibración. Verifica los resultados
            manualmente antes de incluirlos en el anexo de cálculo SEC.
          </p>
        </div>
      </div>

      {/* ── CONTENIDO ────────────────────────────────────────────────────── */}
      <div className={cn("space-y-4", esFlujo ? "" : "px-4 md:px-6")}>
        {/* ── TABLA DE TRAMOS ────────────────────────────────────────────── */}
        <div
          className="overflow-hidden border border-[var(--border-default)]"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border-default)",
          }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 border-b"
            style={{
              background: "var(--bg-elevated)",
              borderColor: "var(--border-default)",
            }}
          >
            <div className="min-w-0">
              <p
                className="text-caption font-black"
                style={{ color: "var(--text-primary)" }}
              >
                Red de Tuberías — Renouard BP (fórmula de uso habitual; el DS
                N°66 remite a f.1/f.2)
              </p>
              <p
                className="text-caption mt-2"
                style={{ color: "var(--text-muted)" }}
              >
                ΔP (mmCa) = 232000 × d × L_eq × Q^1.82 / D^4.82 ·{" "}
                {metodoFittings === "TABLA_IX"
                  ? "Longitudes equivalentes: Tabla IX DS N°66"
                  : metodoFittings === "FACTOR_20PCT"
                    ? "Se asumió +20 % de la longitud física por accesorios (supuesto de diseño)"
                    : "Longitud equivalente real de accesorios ingresada por tramo"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {plantillaId && (
                <B2BButton
                  variant="outline"
                  tamano="sm"
                  icon={Database}
                  onClick={cargarRedTipica}
                >
                  Red típica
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
              {propuestos > 0 && (
                <B2BButton
                  variant="outline"
                  tamano="sm"
                  icon={CheckCircle2}
                  onClick={confirmarPropuesta}
                >
                  Confirmar propuesta ({propuestos})
                </B2BButton>
              )}
            <button
              onClick={addTramo}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-caption font-black uppercase tracking-widest transition-transform hover:scale-105"
              style={{
                background: "rgba(249,115,22,0.10)",
                border: "1px solid rgba(249,115,22,0.25)",
                color: "var(--primary)",
              }}
            >
              <Plus size={11} /> Agregar Tramo
            </button>
            </div>
          </div>
          {propuestos > 0 && (
            <p
              className="px-4 py-2 text-caption"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-secondary)",
              }}
            >
              <strong style={{ color: "var(--text-primary)" }}>ESTIMATIVO</strong>
              {" · "}
              {propuestos} tramo(s) con largo y diámetro propuestos por el
              sistema. No son resultado de cálculo ni exigencia del DS N°66:
              corrígelos con el isométrico y confirma.
            </p>
          )}
          <AvisoPlanillaCelular que="La planilla de tramos" />
          <div className="p-2 overflow-x-auto">
            <div className="min-w-[960px]">
              <EnterpriseDataGrid
                columns={gridColumns}
                data={gridData}
                onChange={handleCircuitsChange}
                onDeleteRow={deleteTramo}
                emptyMessage="Sin tramos. Agrega el primero con el botón de arriba."
                rowClassName={(row) =>
                  row.status === "FALLA"
                    ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]"
                    : ""
                }
              />
            </div>
          </div>
        </div>

        {/* ── QMS ──────────────────────────────────────────────── */}
        {resultado && resultado.qmsResult && (
          <div className="grid grid-cols-1 gap-4">
            {/* QMS */}
            {resultado.qmsResult && (
              <div
                className="border border-[var(--border-default)]"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                  borderTop: "2px solid var(--primary)",
                }}
              >
                <div
                  className="flex items-center gap-2 px-4 py-4 border-b"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <Flame size={13} style={{ color: "var(--primary)" }} />
                  <p
                    className="text-caption font-black uppercase tracking-widest"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Caudal Máximo Simultáneo (QMS)
                  </p>
                  <span
                    className="text-caption px-2 py-0.5 rounded font-black ml-auto"
                    style={{
                      background: "rgba(249,115,22,0.1)",
                      color: "var(--primary)",
                    }}
                  >
                    DS N°66
                  </span>
                </div>
                <div className="p-4 overflow-x-auto">
                  <table
                    className="w-full"
                    style={{ borderCollapse: "collapse", fontSize: "var(--tipo-caption)" }}
                  >
                    <thead>
                      <tr style={{ background: "var(--ink)" }}>
                        {[
                          "Artefacto",
                          "Q unit. (m³/h)",
                          "Factor simult.",
                          "Q contrib.",
                        ].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "4.0px 8px",
                              color: "var(--text-muted)",
                              fontWeight: 900,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                              textAlign: "left",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {resultado.qmsResult.artefactosOrdenados.map((a, i) => (
                        <tr
                          key={a.id}
                          style={{
                            borderBottom: "1px solid var(--border-subtle)",
                            background:
                              i % 2 === 0
                                ? "var(--bg-surface)"
                                : "var(--bg-elevated)",
                          }}
                        >
                          <td
                            style={{
                              padding: "3.0px 8px",
                              color: "var(--text-primary)",
                              fontWeight: 600,
                            }}
                          >
                            {a.nombre}
                          </td>
                          <td
                            style={{
                              padding: "3.0px 8px",
                              fontFamily: "monospace",
                              color: "var(--primary)",
                              textAlign: "right",
                            }}
                          >
                            {(a.caudalM3h ?? 0).toFixed(4)}
                          </td>
                          <td
                            style={{
                              padding: "3.0px 8px",
                              fontFamily: "monospace",
                              color: "var(--text-secondary)",
                              textAlign: "center",
                            }}
                          >
                            {(
                              resultado.qmsResult!.factoresPorArtefacto[i] * 100
                            ).toFixed(0)}
                            %
                          </td>
                          <td
                            style={{
                              padding: "3.0px 8px",
                              fontFamily: "monospace",
                              color: "var(--status-warning)",
                              textAlign: "right",
                            }}
                          >
                            {(
                              (a.caudalM3h ?? 0) *
                              resultado.qmsResult!.factoresPorArtefacto[i]
                            ).toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr
                        style={{
                          background: "var(--ink)",
                          borderTop: "2px solid var(--primary)",
                        }}
                      >
                        <td
                          colSpan={3}
                          style={{
                            padding: "8px 8px",
                            color: "var(--primary)",
                            fontWeight: 900,
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                          }}
                        >
                          QMS TOTAL
                        </td>
                        <td
                          style={{
                            padding: "8px 8px",
                            fontFamily: "monospace",
                            color: "var(--status-warning)",
                            fontWeight: 900,
                            fontSize: "var(--tipo-caption)",
                            textAlign: "right",
                          }}
                        >
                          {resultado.qmsResult.caudalSimultaneoM3h.toFixed(4)}{" "}
                          m³/h
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── AUDITORÍA ARTEFACTOS TIPO A — DS N°66 Art. 61-63 ──────────── */}
        {tipoAResultados.length > 0 && (
          <div
            className="rounded-xl border shadow-card"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-default)",
              borderTop: "2px solid var(--status-error)",
            }}
          >
            <div
              className="flex flex-wrap items-center gap-2 px-4 py-4 border-b"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <ShieldAlert
                size={13}
                className="shrink-0"
                style={{ color: "var(--status-error)" }}
              />
              <div className="min-w-0 flex-1">
                <p
                  className="text-caption font-black uppercase tracking-widest"
                  style={{ color: "var(--text-primary)" }}
                >
                  Auditoría Artefactos Tipo A — DS N°66 Art. 61, 62, 63
                </p>
                <p
                  className="text-caption"
                  style={{ color: "var(--text-muted)" }}
                >
                  Sin evacuación propia de humos. Marcar los que apliquen e
                  ingresar datos del recinto.
                </p>
              </div>
              <span
                className="ml-auto text-caption px-2 py-0.5 rounded font-black"
                style={{ background: "color-mix(in srgb, var(--status-error) 10%, transparent)", color: "var(--status-error)" }}
              >
                RIESGO VITAL
              </span>
            </div>
            <div className="overflow-x-auto">
              <table
                className="w-full"
                style={{ borderCollapse: "collapse", fontSize: "var(--tipo-caption)" }}
              >
                <thead>
                  <tr style={{ background: "var(--ink)" }}>
                    {[
                      "Tipo A",
                      "Artefacto / Tramo",
                      "P (kW)",
                      "V_min (m³)",
                      "V real (m³)",
                      "Ventilación",
                      "A_celosía_min (cm²)",
                      "A real (cm²)",
                      "Art.62",
                      "Art.63",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "4.0px 8px",
                          color: "var(--text-muted)",
                          fontWeight: 900,
                          fontSize: "var(--tipo-caption)",
                          textTransform: "uppercase",
                          letterSpacing: "0.07em",
                          textAlign: "center",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tipoAResultados.map(
                    ({ tramo, resultado: r }, idx) => {
                      const item = tipoAData[tramo.id] ?? defaultTipoAItem();
                      const rowBg =
                        idx % 2 === 0
                          ? "var(--bg-surface)"
                          : "var(--bg-elevated)";
                      const art62ok = r.cumpleVolumen === true;
                      const art62fail = r.cumpleVolumen === false;
                      const art63ok = r.cumpleCelosia === true;
                      const art63fail = r.cumpleCelosia === false;

                      return (
                        <tr
                          key={tramo.id}
                          style={{
                            borderBottom: "1px solid var(--border-subtle)",
                            background: item.estipoA
                              ? art62fail || art63fail
                                ? "rgba(220,38,38,0.05)"
                                : rowBg
                              : rowBg,
                          }}
                        >
                          {/* Checkbox Tipo A */}
                          <td
                            style={{ padding: "4.0px 8px", textAlign: "center" }}
                          >
                            <input
                              type="checkbox"
                              checked={item.estipoA}
                              onChange={(e) =>
                                patchTipoA(tramo.id, {
                                  estipoA: e.target.checked,
                                })
                              }
                              style={{
                                accentColor: "var(--status-error)",
                                // Mínimo táctil 24 px (auditoría responsive).
                                width: 24,
                                height: 24,
                                cursor: "pointer",
                              }}
                            />
                          </td>
                          {/* Artefacto */}
                          <td
                            style={{
                              padding: "4.0px 8px",
                              color: "var(--text-primary)",
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {tramo.artefacto || tramo.nombre}
                          </td>
                          {/* Potencia */}
                          <td
                            style={{
                              padding: "4.0px 8px",
                              textAlign: "right",
                              fontFamily: "monospace",
                              color: "var(--primary)",
                              fontWeight: 700,
                            }}
                          >
                            {(
                              GAS_ARTIFACTS.find(
                                (a) => a.name === tramo.artefacto,
                              )?.powerKw ?? 0
                            ).toFixed(0)}
                          </td>
                          {/* V_min */}
                          <td
                            style={{
                              padding: "4.0px 8px",
                              textAlign: "right",
                              fontFamily: "monospace",
                              color: r.volumenMinimoM3
                                ? "var(--status-warning)"
                                : "var(--text-muted)",
                            }}
                          >
                            {item.estipoA
                              ? r.volumenMinimoM3 != null
                                ? r.volumenMinimoM3.toFixed(1)
                                : "—"
                              : "—"}
                          </td>
                          {/* V real input */}
                          <td style={{ padding: "3.0px 8px" }}>
                            {item.estipoA && r.requiereVolumenMinimo ? (
                              <input
                                type="number"
                                min={0}
                                step={0.5}
                                value={item.volumenM3 || ""}
                                onChange={(e) =>
                                  patchTipoA(tramo.id, {
                                    volumenM3: +e.target.value,
                                  })
                                }
                                placeholder="m³"
                                style={{
                                  width: 56,
                                  background: "transparent",
                                  border: "none",
                                  borderBottom:
                                    "1px solid var(--border-default)",
                                  outline: "none",
                                  fontFamily: "monospace",
                                  fontSize: "var(--tipo-caption)",
                                  minHeight: 24,
                                  textAlign: "right",
                                  color: "var(--text-primary)",
                                }}
                              />
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>
                                —
                              </span>
                            )}
                          </td>
                          {/* Tipo ventilación */}
                          <td
                            style={{ padding: "3.0px 8px", textAlign: "center" }}
                          >
                            {item.estipoA ? (
                              <select
                                value={item.tipoVent}
                                onChange={(e) =>
                                  patchTipoA(tramo.id, {
                                    tipoVent: e.target
                                      .value as TipoAItemInput["tipoVent"],
                                  })
                                }
                                style={{
                                  background: "transparent",
                                  border: "1px solid var(--border-subtle)",
                                  borderRadius: 4,
                                  fontSize: "var(--tipo-caption)",
                                  minHeight: 24,
                                  color: "var(--text-primary)",
                                  padding: "2.0px 4.0px",
                                }}
                              >
                                <option value="DIRECTA">Directa</option>
                                <option value="INDIRECTA">Indirecta</option>
                              </select>
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>
                                —
                              </span>
                            )}
                          </td>
                          {/* A_celosía_min */}
                          <td
                            style={{
                              padding: "4.0px 8px",
                              textAlign: "right",
                              fontFamily: "monospace",
                              color: "var(--status-warning)",
                              fontWeight: 700,
                            }}
                          >
                            {item.estipoA
                              ? r.superficieCelosiaMinCm2.toFixed(0)
                              : "—"}
                          </td>
                          {/* A_celosía real input */}
                          <td style={{ padding: "3.0px 8px" }}>
                            {item.estipoA ? (
                              <input
                                type="number"
                                min={0}
                                step={10}
                                value={item.celosiaCm2 || ""}
                                onChange={(e) =>
                                  patchTipoA(tramo.id, {
                                    celosiaCm2: +e.target.value,
                                  })
                                }
                                placeholder="cm²"
                                style={{
                                  width: 60,
                                  background: "transparent",
                                  border: "none",
                                  borderBottom:
                                    "1px solid var(--border-default)",
                                  outline: "none",
                                  fontFamily: "monospace",
                                  fontSize: "var(--tipo-caption)",
                                  minHeight: 24,
                                  textAlign: "right",
                                  color: "var(--text-primary)",
                                }}
                              />
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>
                                —
                              </span>
                            )}
                          </td>
                          {/* Art.62 badge */}
                          <td
                            style={{ padding: "4.0px 8px", textAlign: "center" }}
                          >
                            {!item.estipoA || !r.requiereVolumenMinimo ? (
                              <span
                                style={{
                                  color: "var(--text-muted)",
                                  fontSize: "var(--tipo-caption)",
                                }}
                              >
                                No aplica
                              </span>
                            ) : art62ok ? (
                              <span
                                style={{
                                  background: "color-mix(in srgb, var(--status-success) 15%, transparent)",
                                  color: "var(--status-success)",
                                  padding: "1.0px 8px",
                                  borderRadius: 9,
                                  fontWeight: 900,
                                  fontSize: "var(--tipo-caption)",
                                }}
                              >
                                ✓ OK
                              </span>
                            ) : art62fail ? (
                              <span
                                style={{
                                  background: "color-mix(in srgb, var(--status-error) 12%, transparent)",
                                  color: "var(--status-error)",
                                  padding: "1.0px 8px",
                                  borderRadius: 9,
                                  fontWeight: 900,
                                  fontSize: "var(--tipo-caption)",
                                }}
                              >
                                ✗ FALLA
                              </span>
                            ) : (
                              <span style={{ color: "var(--status-warning)", fontSize: "var(--tipo-caption)" }}>
                                Ingresar V
                              </span>
                            )}
                          </td>
                          {/* Art.63 badge */}
                          <td
                            style={{ padding: "4.0px 8px", textAlign: "center" }}
                          >
                            {!item.estipoA ? (
                              <span
                                style={{
                                  color: "var(--text-muted)",
                                  fontSize: "var(--tipo-caption)",
                                }}
                              >
                                No aplica
                              </span>
                            ) : art63ok ? (
                              <span
                                style={{
                                  background: "color-mix(in srgb, var(--status-success) 15%, transparent)",
                                  color: "var(--status-success)",
                                  padding: "1.0px 8px",
                                  borderRadius: 9,
                                  fontWeight: 900,
                                  fontSize: "var(--tipo-caption)",
                                }}
                              >
                                ✓ OK
                              </span>
                            ) : art63fail ? (
                              <span
                                style={{
                                  background: "color-mix(in srgb, var(--status-error) 12%, transparent)",
                                  color: "var(--status-error)",
                                  padding: "1.0px 8px",
                                  borderRadius: 9,
                                  fontWeight: 900,
                                  fontSize: "var(--tipo-caption)",
                                }}
                              >
                                ✗ FALLA
                              </span>
                            ) : (
                              <span style={{ color: "var(--status-warning)", fontSize: "var(--tipo-caption)" }}>
                                Ingresar A
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
            {/* Warnings activos */}
            {tipoAResultados.some(
              (x) => x.input.estipoA && x.resultado.warnings.length > 0,
            ) && (
              <div className="px-4 pb-4 pt-2 space-y-2">
                {tipoAResultados.flatMap(({ tramo, input, resultado: r }) =>
                  input.estipoA
                    ? r.warnings.map((w, i) => (
                        <p
                          key={`${tramo.id}-${i}`}
                          className="text-caption font-semibold flex items-start gap-2"
                          style={{ color: "var(--status-error)" }}
                        >
                          <AlertTriangle
                            size={10}
                            className="shrink-0 mt-2"
                          />
                          <span>
                            [{tramo.artefacto || tramo.nombre}] {w}
                          </span>
                        </p>
                      ))
                    : [],
                )}
              </div>
            )}
            {/* Leyenda */}
            <div
              className="px-4 pb-4 flex flex-wrap gap-x-4 gap-y-2 border-t"
              style={{ borderColor: "var(--border-subtle)", paddingTop: 8 }}
            >
              <p
                className="text-caption"
                style={{ color: "var(--text-muted)" }}
              >
                <b>Art. 70.2.1 (Tabla XX) — criterio provisional:</b> V_min (m³)
                = P (kW) − 8 [P &gt; 16 kW]
              </p>
              <p
                className="text-caption"
                style={{ color: "var(--text-muted)" }}
              >
                <b>Art. 70.2.2 (Tabla XXI) — criterio provisional:</b> A_min = P
                × 4 cm² (directa) / P × 5 cm² (indirecta) [P &gt; 25 kW]
              </p>
              <p
                className="text-caption"
                style={{ color: "var(--text-muted)" }}
              >
                <Home size={8} className="inline mr-0.5" />
                Tipo A: combustión con aire interior — sin flue propio
                (calefones murales, calefactores).
              </p>
            </div>
          </div>
        )}

        {/* ── ISOMÉTRICO ─────────────────────────────────────────────────── */}
        <IsometricoGas segments={tramos} onImageGenerated={setIsoUri} />

        {/* ── EQUIPO DE CILINDROS GLP: se captura en el paso Cálculo ─────── */}
        {!esFlujo &&
          gasType === "GLP" &&
          tipoInstalacionGLP === "CILINDROS_45KG" && (
            <DimensionamientoGLP
              projectId={projectId ?? null}
              comunaProyecto={comuna}
              onResumen={setResumenGLP}
            />
          )}

        {/* ── VERIFICACIÓN DS 66: se revisa en el paso Revisión ───────────── */}
        {!esFlujo && (
          <VerificacionDS66
            projectId={projectId}
            tramos={tramos}
            gasType={gasType}
            potenciaTotalKw={artefactos.reduce((s, a) => s + a.potenciaKw, 0)}
            maxVelocidadMs={maxVelocidad}
          />
        )}

        {/* ── PLANILLA TÉCNICA: se genera en el paso Documentos ───────────── */}
        {!esFlujo && (
          <PlanillaTecnica
          titulo="Memoria de Cálculo Gas — Renouard DS N°66"
          especialidad="gas"
          normativa="DS N°66/2007 SEC Chile"
          proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
        >
          <TablaResultados
            titulo="Verificación Normativa DS N°66/2007 SEC"
            resultados={[
              {
                descripcion: `ΔP del recorrido crítico (${gasType})`,
                valorCalculado: resultado
                  ? resultado.deltaPTotalPa.toFixed(1)
                  : "Pendiente",
                unidad: "Pa",
                limiteNormativo: `≤ ${limitePa} Pa (referencia)`,
                cumple: resultado !== null && resultado.isValid,
                verificar:
                  resultado !== null &&
                  resultado.isValid &&
                  !LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII,
                normativa: "DS N°66 45.2.9 d (Tabla VIII, sin contrastar)",
              },
              {
                descripcion: "Velocidad máxima en red BP",
                valorCalculado: maxVelocidad.toFixed(2),
                unidad: "m/s",
                limiteNormativo: "≤ 20 m/s",
                cumple: maxVelocidad <= 20,
                normativa:
                  "Resguardo de diseño (DS N°66 45.2.9 d: 40 m/s sobre presión directa)",
              },
              ...(resultado?.qmsResult
                ? [
                    {
                      descripcion:
                        "Caudal de diseño (simultaneidad 1,0, DS N°66 45.2.9 b.2)",
                      valorCalculado:
                        resultado.qmsResult.caudalSimultaneoM3h.toFixed(4),
                      unidad: "m³/h",
                      limiteNormativo: "≤ Cap. red",
                      cumple: true,
                      normativa: "DS N°66",
                    },
                  ]
                : []),
            ]}
          />

          {resultado && !resultado.isValid && resultado.warnings.length > 0 && (
            <div
              className="mt-4 p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl"
              style={{ background: "color-mix(in srgb, var(--status-error) 8%, transparent)" }}
            >
              <h4
                className="text-cuerpo font-black uppercase tracking-widest mb-2 flex items-center gap-2"
                style={{ color: "var(--status-error)" }}
              >
                <AlertTriangle size={15} /> Infracciones DS N°66/2007
              </h4>
              {resultado.warnings.map((w, i) => (
                <p
                  key={i}
                  className="text-caption font-medium mb-2"
                  style={{ color: "var(--status-error)" }}
                >
                  <span className="font-bold mr-2">•</span>
                  {w}
                </p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-4 mt-6 no-print">
            <button
              onClick={() => exportarMemoriaPDF("Memoria-Gas-ObraPro")}
              className="flex items-center gap-2 px-6 py-2 text-caption font-black uppercase tracking-widest transition-colors hover:opacity-80"
              style={{ background: "var(--text-primary)", color: "var(--bg-surface)" }}
            >
              <FileDown size={13} /> PDF (imprimir)
            </button>
            <button
              onClick={generateDOCX}
              className="flex items-center gap-2 px-6 py-2 text-caption font-black uppercase tracking-widest transition-colors hover:opacity-80"
              style={{ background: "var(--text-primary)", color: "var(--bg-surface)" }}
            >
              <FileDown size={13} /> Word
            </button>
          </div>
        </PlanillaTecnica>
        )}
      </div>

      <B2BConfirmModal
        abierto={confirmarLimpiar}
        onCerrar={() => setConfirmarLimpiar(false)}
        onConfirmar={() => {
          setEstado(construirEstadoInicial(), "Reset");
          setConfirmarLimpiar(false);
        }}
        titulo="Limpiar todos los tramos"
        mensaje="¿Limpiar todos los tramos de la memoria de gas? Se restablecerá el estado inicial."
        textoConfirmar="Limpiar tramos"
      />
    </div>
  );
}
