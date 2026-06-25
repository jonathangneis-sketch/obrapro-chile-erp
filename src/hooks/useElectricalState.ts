/**
 * ESTUDIOS MVP — useElectricalState
 *
 * Hook de estado para el módulo de instalaciones eléctricas SEC.
 *
 * Responsabilidades:
 *   - Gestión de filas de circuitos (CRUD + persistencia localStorage)
 *   - Vinculación a proyectos del portafolio
 *   - Sincronización bidireccional con localStorage de proyecto
 *   - Cálculo determinístico (delegado a ElectricalEngine)
 *   - Exposición de resultados calculados (circuitos + resumen + rawAudit)
 *
 * Fuera de este hook (no es su responsabilidad):
 *   - Renderizado JSX
 *   - Generación / exportación de PDFs
 *   - Interacción con Firestore (eso es responsabilidad de projectService)
 */

"use client";

import { useState, useEffect, useCallback, useMemo, startTransition } from "react";
import { ElectricalEngine } from "@/lib/engines/electric";

// ─── Domain constants ────────────────────────────────────────────────────────

const SYSTEM_VOLTAGE_MONO = 220 as const;
const SYSTEM_VOLTAGE_TRI = 380 as const;
const COPPER_RESISTIVITY = 0.0171 as const; // Ω·mm²/m — cobre a 20°C (estándar RIC)
const DEMAND_THRESHOLD_W = 3000 as const;
const DEMAND_FACTOR_BASE = 1.0 as const;
const DEMAND_FACTOR_EXCESS = 0.35 as const;
const MAX_VOLTAGE_DROP_SUPPLY_PCT = 3 as const;
const MAX_VOLTAGE_DROP_CIRCUIT_PCT = 5 as const;

/** Ductos disponibles para selección — RIC N°04 Art. 8 */
export const DUCTO_OPTIONS = [
  { id: "pvc_20", label: "PVC 20mm" },
  { id: "pvc_25", label: "PVC 25mm" },
  { id: "pvc_32", label: "PVC 32mm" },
  { id: "emt_12", label: "EMT 1/2\"" },
  { id: "emt_34", label: "EMT 3/4\"" },
  { id: "emt_1",  label: "EMT 1\"" },
] as const;

// ─── Enums ───────────────────────────────────────────────────────────────────

export enum CircuitType {
  Iluminacion = "Iluminación",
  EnchufesNormales = "Enchufes Normales",
  Climatizacion = "Climatización",
  Fuerza = "Fuerza",
  Empalme = "Empalme",
  CircuitoEspecial = "Circuito Especial",
}

export enum ComplianceStatus {
  OK = "OK",
  WARNING = "WARNING",
  CRITICAL = "CRITICAL",
  INCOMPLETE = "INCOMPLETE",
}

// ─── Interfaces ──────────────────────────────────────────────────────────────

export interface ConductorSpec {
  sectionMm2: number;
  breakerLabel: string;
  breakerAmperes: number;
}

export interface VoltageDropResult {
  deltaV: number;
  dropPct: number;
  maxAllowedPct: number;
  exceeds: boolean;
}

export interface CircuitValidation {
  status: ComplianceStatus;
  alerts: string[];
}

export interface CircuitRow {
  id: string;
  type: CircuitType;
  quantity: string;
  powerW: string;
  lengthCm: string;
  /** Fases del circuito: 1 = monofásico 220V, 3 = trifásico 380V */
  phases: 1 | 3;
  /** ID del ducto seleccionado — RIC N°04 Art. 8 */
  ductoId: string;
  /** Cantidad de conductores agrupados en el ducto — factor corrección agrupamiento */
  numConductoresAgrupados: number;
}

export interface CircuitCalculated {
  id: string;
  type: CircuitType;
  quantity: number;
  powerW: number;
  lengthCm: number;
  totalPowerW: number;
  currentA: number;
  spec: ConductorSpec;
  voltageDrop: VoltageDropResult | null;
  validation: CircuitValidation;
}

export interface ProjectSummary {
  totalInstalledW: number;
  maxDemandW: number;
  totalCurrentA: number;
  activeAlerts: number;
  criticalAlerts: number;
  overallStatus: ComplianceStatus;
  /** Tensión de sistema: 220V monofásico o 380V trifásico */
  systemVoltage: 220 | 380;
  /** Tipo de sistema: Monofásico o Trifásico */
  systemType: "Monofásico" | "Trifásico";
}

export interface ProjectInfo {
  nombre: string;
  propietario: string;
  profesional: string;
  ubicacion: string;
  rolAvaluo?: string;
  arquitecto?: string;
  comuna?: string;
  destinoEdificacion?: string;
  superficieM2?: number;
  permisoEdificacion?: string;
  profesionalResponsable?: string;
}

// Internal portfolio types

interface PortfolioProject {
  id: string;
  nombre: string;
  tipo: string;
  region: string;
}

interface FilaCargas {
  id: string;
  circuito: string;
  nombre: string;
  uso: string;
  potenciaW: number;
  cantidad: number;
  fp: number;
  fdPercent: number;
  fasesCount: 1 | 3;
  tableroId: string;
}

interface ProjectDetailRecord {
  id: string;
  nombre: string;
  mandante?: string;
  region?: string;
  cuadroCargas: FilaCargas[];
  tableros?: { id: string; nombre: string }[];
  rolAvaluo?: string;
  arquitecto?: string;
  comuna?: string;
  destinoEdificacion?: string;
  superficieM2?: number;
  permisoEdificacion?: string;
  profesionalResponsable?: string;
}

// ─── Conductor specs (RIC 04) ─────────────────────────────────────────────────

export const CONDUCTOR_SPECS: Record<CircuitType, ConductorSpec> = {
  [CircuitType.Iluminacion]:       { sectionMm2: 1.5, breakerLabel: "1x10A",  breakerAmperes: 10 },
  [CircuitType.EnchufesNormales]:  { sectionMm2: 2.5, breakerLabel: "1x16A",  breakerAmperes: 16 },
  [CircuitType.Climatizacion]:     { sectionMm2: 2.5, breakerLabel: "1x16A",  breakerAmperes: 16 },
  [CircuitType.Fuerza]:            { sectionMm2: 4.0, breakerLabel: "1x20A",  breakerAmperes: 20 },
  [CircuitType.Empalme]:           { sectionMm2: 4.0, breakerLabel: "2x25A",  breakerAmperes: 25 },
  [CircuitType.CircuitoEspecial]:  { sectionMm2: 4.0, breakerLabel: "1x20A",  breakerAmperes: 20 },
};

// ─── Pure math utilities ──────────────────────────────────────────────────────

function parseInputSafe(raw: string): number {
  const n = parseFloat(raw);
  return Number.isNaN(n) ? -1 : n;
}

function calcMaxDemand(totalW: number): number {
  if (!Number.isFinite(totalW) || totalW <= 0) return 0;
  if (totalW <= DEMAND_THRESHOLD_W) return totalW * DEMAND_FACTOR_BASE;
  return (
    DEMAND_THRESHOLD_W * DEMAND_FACTOR_BASE +
    (totalW - DEMAND_THRESHOLD_W) * DEMAND_FACTOR_EXCESS
  );
}

function calcCurrent(powerW: number, voltage: number = SYSTEM_VOLTAGE_MONO): number {
  return powerW / voltage;
}

function calcVoltageDrop(
  lengthCm: number,
  sectionMm2: number,
  currentA: number,
  circuitType: CircuitType,
  systemVoltage: number = SYSTEM_VOLTAGE_MONO
): VoltageDropResult {
  const lengthM = lengthCm / 100;
  const deltaV = ((COPPER_RESISTIVITY * lengthM) / sectionMm2) * currentA * 2;
  const dropPct = (deltaV / systemVoltage) * 100;
  const maxAllowedPct =
    circuitType === CircuitType.Empalme
      ? MAX_VOLTAGE_DROP_SUPPLY_PCT
      : MAX_VOLTAGE_DROP_CIRCUIT_PCT;
  return { deltaV, dropPct, maxAllowedPct, exceeds: dropPct > maxAllowedPct };
}

// ─── Portfolio mapping helpers ────────────────────────────────────────────────

function usoToCircuitType(uso: string): CircuitType {
  const map: Record<string, CircuitType> = {
    Alumbrado:    CircuitType.Iluminacion,
    "Iluminación": CircuitType.Iluminacion,
    Enchufes:     CircuitType.EnchufesNormales,
    Fuerza:       CircuitType.Fuerza,
    Clima:        CircuitType.Climatizacion,
    "Climatización": CircuitType.Climatizacion,
    Empalme:      CircuitType.Empalme,
  };
  return map[uso] ?? CircuitType.CircuitoEspecial;
}

function circuitTypeToUso(type: CircuitType): string {
  const map: Record<CircuitType, string> = {
    [CircuitType.Iluminacion]:      "Alumbrado",
    [CircuitType.EnchufesNormales]: "Enchufes",
    [CircuitType.Climatizacion]:    "Clima",
    [CircuitType.Fuerza]:           "Fuerza",
    [CircuitType.Empalme]:          "Empalme",
    [CircuitType.CircuitoEspecial]: "Fuerza",
  };
  return map[type];
}

function filaToCircuitRow(fila: FilaCargas): CircuitRow {
  return {
    id:       fila.id,
    type:     usoToCircuitType(fila.uso),
    quantity: String(fila.cantidad),
    powerW:   String(fila.potenciaW),
    lengthCm: "1500",
    phases:   (fila.fasesCount === 3 ? 3 : 1) as 1 | 3,
    ductoId:  "pvc_20",
    numConductoresAgrupados: 3,
  };
}

function circuitRowToFila(row: CircuitRow, original?: FilaCargas): FilaCargas {
  const cantidad = parseFloat(row.quantity);
  const potenciaW = parseFloat(row.powerW);
  return {
    id:         row.id,
    circuito:   original?.circuito ?? row.id.slice(-4).toUpperCase(),
    nombre:     original?.nombre   ?? row.type,
    uso:        circuitTypeToUso(row.type),
    potenciaW:  Number.isFinite(potenciaW) ? potenciaW : original?.potenciaW ?? 0,
    cantidad:   Number.isFinite(cantidad)  ? cantidad  : original?.cantidad  ?? 1,
    fp:         original?.fp         ?? 0.93,
    fdPercent:  original?.fdPercent  ?? 100,
    fasesCount: original?.fasesCount ?? 1,
    tableroId:  original?.tableroId  ?? "",
  };
}

// ─── Row factory ─────────────────────────────────────────────────────────────

let _rowCounter = 0;

function generateRowId(): string {
  _rowCounter += 1;
  return `circuit_${Date.now()}_${_rowCounter}`;
}

export function createEmptyRow(type: CircuitType = CircuitType.Iluminacion): CircuitRow {
  return { id: generateRowId(), type, quantity: "", powerW: "", lengthCm: "", phases: 1, ductoId: "pvc_20", numConductoresAgrupados: 3 };
}

const DEFAULT_ROWS: CircuitRow[] = [
  { ...createEmptyRow(CircuitType.Iluminacion),      quantity: "4", powerW: "60",   lengthCm: "1500" },
  { ...createEmptyRow(CircuitType.EnchufesNormales), quantity: "6", powerW: "200",  lengthCm: "2000" },
  { ...createEmptyRow(CircuitType.Empalme),          quantity: "1", powerW: "4000", lengthCm: "300"  },
];

const DEFAULT_PROJECT_INFO: ProjectInfo = {
  nombre:      "EDIFICIO DE AUDITORÍA ALPHA",
  propietario: "SOPORTE INDUSTRIAL SA",
  profesional: "ING. JONATHAN VALDÉS",
  ubicacion:   "METROPOLITANA / SANTIAGO",
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useElectricalState(externalProjectId?: string) {
  const [rows, setRows]             = useState<CircuitRow[]>([]);
  const [projectInfo, setProjectInfo] = useState<ProjectInfo>(DEFAULT_PROJECT_INFO);
  const [portfolioProjects, setPortfolioProjects] = useState<PortfolioProject[]>([]);
  const [linkedProjectId, setLinkedProjectId]     = useState<string>("");
  const [originalFilas, setOriginalFilas]         = useState<FilaCargas[]>([]);
  const [syncStatus, setSyncStatus] = useState<"idle" | "success" | "error">("idle");

  // ── Initial load ────────────────────────────────────────────────────────
  useEffect(() => {
    if (externalProjectId) {
      handleLinkProject(externalProjectId);
      return;
    }

    // Hydrate from localStorage
    const savedRows = localStorage.getItem("sec_cargas_rows");
    const savedProj = localStorage.getItem("sec_cargas_project");
    const savedProjects = localStorage.getItem("mock_projects");

    startTransition(() => {
      if (savedRows) {
        try { setRows(JSON.parse(savedRows)); } catch { setRows(DEFAULT_ROWS); }
      } else {
        setRows(DEFAULT_ROWS);
      }
      if (savedProj) {
        try { setProjectInfo(JSON.parse(savedProj)); } catch { /* keep defaults */ }
      }
      if (savedProjects) {
        try {
          const parsed = JSON.parse(savedProjects) as PortfolioProject[];
          setPortfolioProjects(Array.isArray(parsed) ? parsed : []);
        } catch { /* degrade gracefully */ }
      }
    });
  }, [externalProjectId]);

  // ── Link to a portfolio project ──────────────────────────────────────────
  function handleLinkProject(id: string) {
    setLinkedProjectId(id);
    setSyncStatus("idle");
    if (!id) return;

    try {
      const raw = localStorage.getItem(`project_data_${id}`);
      if (!raw) return;
      const detail = JSON.parse(raw) as ProjectDetailRecord;
      const filas: FilaCargas[] = Array.isArray(detail.cuadroCargas) ? detail.cuadroCargas : [];

      setOriginalFilas(filas);
      const mapped = filas.map(filaToCircuitRow);
      setRows(mapped);
      localStorage.setItem("sec_cargas_rows", JSON.stringify(mapped));

      setProjectInfo(prev => ({
        ...prev,
        nombre:      detail.nombre    ?? prev.nombre,
        propietario: detail.mandante  ?? prev.propietario,
        ubicacion:   detail.region    ?? prev.ubicacion,
        rolAvaluo:   detail.rolAvaluo,
        arquitecto:  detail.arquitecto,
        comuna:      detail.comuna,
        destinoEdificacion: detail.destinoEdificacion,
        superficieM2: detail.superficieM2,
        permisoEdificacion: detail.permisoEdificacion,
        profesionalResponsable: detail.profesionalResponsable,
      }));
    } catch (err) {
      console.error("[useElectricalState] Error loading project data:", err);
    }
  }

  // ── Push edits back to the portfolio project record ──────────────────────
  const handleSyncToProject = () => {
    if (!linkedProjectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${linkedProjectId}`);
      if (!raw) { setSyncStatus("error"); return; }
      const detail = JSON.parse(raw) as ProjectDetailRecord;

      const originMap = new Map<string, FilaCargas>(originalFilas.map(f => [f.id, f]));
      const updatedFilas = rows.map(row => circuitRowToFila(row, originMap.get(row.id)));

      const updated: ProjectDetailRecord = { ...detail, cuadroCargas: updatedFilas };
      localStorage.setItem(`project_data_${linkedProjectId}`, JSON.stringify(updated));
      setOriginalFilas(updatedFilas);
      setSyncStatus("success");
      setTimeout(() => setSyncStatus("idle"), 2500);
    } catch (err) {
      console.error("[useElectricalState] Error syncing project data:", err);
      setSyncStatus("error");
      setTimeout(() => setSyncStatus("idle"), 3000);
    }
  };

  // ── Row mutations ─────────────────────────────────────────────────────────

  const persistRows = (next: CircuitRow[]) => {
    setRows(next);
    localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
  };

  const handleAddRow = () => {
    setRows(prev => {
      const next = [...prev, createEmptyRow()];
      localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
      return next;
    });
  };

  const handleUpdateRow = (id: string, field: keyof CircuitRow, value: string) => {
    setRows(prev => {
      const next = prev.map(r => r.id === id ? { ...r, [field]: value } : r);
      localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
      return next;
    });
  };

  const handleRemoveRow = (id: string) => {
    setRows(prev => {
      const next = prev.filter(r => r.id !== id);
      localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
      return next;
    });
  };

  const saveProjectInfo = (info: ProjectInfo) => {
    setProjectInfo(info);
    localStorage.setItem("sec_cargas_project", JSON.stringify(info));
  };

  // ── Deterministic computation (memoized) ──────────────────────────────────

  const { calculatedCircuits, summary, rawAudit } = useMemo(() => {
    // Determinar si hay algún circuito trifásico → sistema 380V
    const hasTrifasico = rows.some(r => r.phases === 3);
    const systemVoltage = hasTrifasico ? SYSTEM_VOLTAGE_TRI : SYSTEM_VOLTAGE_MONO;
    const systemType = hasTrifasico ? "Trifásico" as const : "Monofásico" as const;

    // Build engine input
    const engineInput = {
      id: "main-tablero",
      type: "DISTRIBUCION" as const,
      phases: (hasTrifasico ? 3 : 1) as 1 | 3,
      circuits: rows.map(r => ({
        id: r.id,
        type: r.type === "Iluminación" ? "ALUMBRADO" : "ENCHUFES",
        powerWatts: parseInputSafe(r.powerW) * parseInputSafe(r.quantity),
        lengthMeters: parseInputSafe(r.lengthCm) / 100,
        location: "INTERIOR" as const,
        phases: (r.phases || 1) as 1 | 3,
        cantidadCentros: parseInputSafe(r.quantity) || 1,
      })),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const audit = ElectricalEngine.auditTablero(engineInput as any);

    const calcCircs: CircuitCalculated[] = rows.map(r => {
      const q = parseInputSafe(r.quantity);
      const p = parseInputSafe(r.powerW);
      const l = parseInputSafe(r.lengthCm);
      const invalid = q < 1 || p <= 0 || l < 0;

      const comp = audit.computedTablero.circuits.find(c => c.id === r.id);
      const res  = audit.circuitResults.find(c => c.circuitId === r.id);

      if (invalid || !comp || !res) {
        return {
          id: r.id, type: r.type,
          quantity: Math.max(0, q), powerW: Math.max(0, p), lengthCm: Math.max(0, l),
          totalPowerW: 0, currentA: 0,
          spec: CONDUCTOR_SPECS[r.type],
          voltageDrop: null,
          validation: { status: ComplianceStatus.INCOMPLETE, alerts: ["Datos incompletos"] },
        };
      }

      const dropPct = res.voltageDropPercent;
      const maxPct  = r.type === CircuitType.Empalme ? MAX_VOLTAGE_DROP_SUPPLY_PCT : MAX_VOLTAGE_DROP_CIRCUIT_PCT;
      const exceeds = dropPct > maxPct;

      const status = exceeds ? ComplianceStatus.CRITICAL : ComplianceStatus.OK;
      const alerts: string[] = [];
      if (exceeds) alerts.push(`RIC 10: Caída de tensión (${dropPct.toFixed(2)}%) supera el máximo del ${maxPct}%.`);

      return {
        id: r.id, type: r.type, quantity: q, powerW: p, lengthCm: l,
        totalPowerW: comp.powerWatts,
        currentA: res.currentIn,
        spec: {
          sectionMm2:     comp.sectionMm2,
          breakerLabel:   `${comp.disyuntorAmp}A`,
          breakerAmperes: comp.disyuntorAmp,
        },
        voltageDrop: {
          deltaV:        0,
          dropPct,
          maxAllowedPct: maxPct,
          exceeds,
        },
        validation: { status, alerts },
      };
    });

    const totalInstalledW = audit.potenciaTotalWatts;
    const maxDemandW      = calcMaxDemand(totalInstalledW);
    const circuitVoltage  = systemVoltage;
    const totalCurrentA   = hasTrifasico
      ? maxDemandW / (Math.sqrt(3) * circuitVoltage * 0.93)
      : calcCurrent(maxDemandW, circuitVoltage);
    const criticalAlerts  = calcCircs.filter(c => c.validation.status === ComplianceStatus.CRITICAL).length;
    const activeAlerts    = calcCircs.filter(c => c.validation.status !== ComplianceStatus.OK).length;

    const summary: ProjectSummary = {
      totalInstalledW,
      maxDemandW,
      totalCurrentA,
      activeAlerts,
      criticalAlerts,
      overallStatus: criticalAlerts > 0
        ? ComplianceStatus.CRITICAL
        : activeAlerts > 0
        ? ComplianceStatus.WARNING
        : ComplianceStatus.OK,
      systemVoltage: circuitVoltage as 220 | 380,
      systemType,
    };

    return { calculatedCircuits: calcCircs, summary, rawAudit: audit };
  }, [rows]);

  // ─── Voltage drop helper (exposed for PDF / external use) ────────────────
  const computeCircuitVoltageDrop = useCallback(
    (lengthCm: number, sectionMm2: number, currentA: number, type: CircuitType) =>
      calcVoltageDrop(lengthCm, sectionMm2, currentA, type),
    []
  );

  return {
    // State
    rows,
    projectInfo,
    portfolioProjects,
    linkedProjectId,
    syncStatus,

    // Computed
    calculatedCircuits,
    summary,
    rawAudit,

    // Mutations
    handleAddRow,
    handleUpdateRow,
    handleRemoveRow,
    handleLinkProject,
    handleSyncToProject,
    saveProjectInfo,
    persistRows,
    computeCircuitVoltageDrop,
  };
}
