"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { 
  Zap, 
  Lock, 
  Eye, 
  AlertTriangle, 
  ShieldCheck, 
  Plus, 
  Trash2, 
  FileDown, 
  Activity, 
  Cpu, 
  Settings, 
  Gauge, 
  Layers
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ElectricalEngine } from "@/lib/engines/electric";
import { ElectricalMemoGenerator, ElectricalMemoPayload } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";

// ─────────────────────────────────────────────────────────────────────────────
// DOMAIN CONSTANTS — RIC normativa SEC Chile
// ─────────────────────────────────────────────────────────────────────────────

const SYSTEM_VOLTAGE_V = 220 as const;
const COPPER_RESISTIVITY = 0.0171 as const; // Ω·mm²/m — cobre a 20°C (estándar RIC)

/** RIC 03 — Factor de demanda habitacional */
const DEMAND_THRESHOLD_W = 3000 as const;
const DEMAND_FACTOR_BASE = 1.0 as const;
const DEMAND_FACTOR_EXCESS = 0.35 as const;

/** RIC 10 — Límites caída de tensión */
const MAX_VOLTAGE_DROP_SUPPLY_PCT = 3 as const; // empalme
const MAX_VOLTAGE_DROP_CIRCUIT_PCT = 5 as const; // circuitos interiores

// ─────────────────────────────────────────────────────────────────────────────
// ENUMS & TYPES
// ─────────────────────────────────────────────────────────────────────────────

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

interface ConductorSpec {
  sectionMm2: number;
  breakerLabel: string;
  breakerAmperes: number;
}

interface VoltageDropResult {
  deltaV: number;
  dropPct: number;
  maxAllowedPct: number;
  exceeds: boolean;
}

interface CircuitValidation {
  status: ComplianceStatus;
  alerts: string[];
}

interface CircuitRow {
  id: string;
  type: CircuitType;
  quantity: string;
  powerW: string;
  lengthCm: string;
}

interface CircuitCalculated {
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

interface ProjectSummary {
  totalInstalledW: number;
  maxDemandW: number;
  totalCurrentA: number;
  activeAlerts: number;
  criticalAlerts: number;
  overallStatus: ComplianceStatus;
}

interface ProjectInfo {
  nombre: string;
  propietario: string;
  profesional: string;
  ubicacion: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// PORTFOLIO TYPES — Minimal interfaces for localStorage compatibility
// ─────────────────────────────────────────────────────────────────────────────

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
}

// ─────────────────────────────────────────────────────────────────────────────
// MAPPING UTILITIES — FilaCargas <-> CircuitRow
// ─────────────────────────────────────────────────────────────────────────────

function usoToCircuitType(uso: string): CircuitType {
  const map: Record<string, CircuitType> = {
    Alumbrado:   CircuitType.Iluminacion,
    Iluminación: CircuitType.Iluminacion,
    Enchufes:    CircuitType.EnchufesNormales,
    Fuerza:      CircuitType.Fuerza,
    Clima:       CircuitType.Climatizacion,
    Climatización: CircuitType.Climatizacion,
    Empalme:     CircuitType.Empalme,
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
    id:        fila.id,
    type:      usoToCircuitType(fila.uso),
    quantity:  String(fila.cantidad),
    powerW:    String(fila.potenciaW),
    lengthCm:  "1500", // default
  };
}

function circuitRowToFila(row: CircuitRow, original?: FilaCargas): FilaCargas {
  const cantidad = parseFloat(row.quantity);
  const potenciaW = parseFloat(row.powerW);
  return {
    id:         row.id,
    circuito:   original?.circuito ?? row.id.slice(-4).toUpperCase(),
    nombre:     original?.nombre   ?? CircuitType[row.type as keyof typeof CircuitType] ?? row.type,
    uso:        circuitTypeToUso(row.type),
    potenciaW:  Number.isFinite(potenciaW) ? potenciaW : original?.potenciaW ?? 0,
    cantidad:   Number.isFinite(cantidad)  ? cantidad  : original?.cantidad  ?? 1,
    fp:         original?.fp         ?? 0.93,
    fdPercent:  original?.fdPercent  ?? 100,
    fasesCount: original?.fasesCount ?? 1,
    tableroId:  original?.tableroId  ?? "",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// CONDUCTOR SPECS — RIC 04 (Reglamento SEC Chile 2021)
// ─────────────────────────────────────────────────────────────────────────────

const CONDUCTOR_SPECS: Record<CircuitType, ConductorSpec> = {
  [CircuitType.Iluminacion]: {
    sectionMm2: 1.5,
    breakerLabel: "1x10A",
    breakerAmperes: 10,
  },
  [CircuitType.EnchufesNormales]: {
    sectionMm2: 2.5,
    breakerLabel: "1x16A",
    breakerAmperes: 16,
  },
  [CircuitType.Climatizacion]: {
    sectionMm2: 2.5,
    breakerLabel: "1x16A",
    breakerAmperes: 16,
  },
  [CircuitType.Fuerza]: {
    sectionMm2: 4.0,
    breakerLabel: "1x20A",
    breakerAmperes: 20,
  },
  [CircuitType.Empalme]: {
    sectionMm2: 4.0,
    breakerLabel: "2x25A",
    breakerAmperes: 25,
  },
  [CircuitType.CircuitoEspecial]: {
    sectionMm2: 4.0,
    breakerLabel: "1x20A",
    breakerAmperes: 20,
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// PURE CALCULATION UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

function isFinitePositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isFiniteNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function parseInputSafe(raw: string): number {
  const n = parseFloat(raw);
  return Number.isNaN(n) ? -1 : n;
}

function calcMaxDemand(totalW: number): number {
  if (!isFinitePositive(totalW)) return 0;
  if (totalW <= DEMAND_THRESHOLD_W) return totalW * DEMAND_FACTOR_BASE;
  return (
    DEMAND_THRESHOLD_W * DEMAND_FACTOR_BASE +
    (totalW - DEMAND_THRESHOLD_W) * DEMAND_FACTOR_EXCESS
  );
}

function calcVoltageDrop(
  lengthCm: number,
  sectionMm2: number,
  currentA: number,
  circuitType: CircuitType
): VoltageDropResult {
  const lengthM = lengthCm / 100;
  const deltaV = ((COPPER_RESISTIVITY * lengthM) / sectionMm2) * currentA * 2;
  const dropPct = (deltaV / SYSTEM_VOLTAGE_V) * 100;
  const maxAllowedPct =
    circuitType === CircuitType.Empalme
      ? MAX_VOLTAGE_DROP_SUPPLY_PCT
      : MAX_VOLTAGE_DROP_CIRCUIT_PCT;

  return {
    deltaV,
    dropPct,
    maxAllowedPct,
    exceeds: dropPct > maxAllowedPct,
  };
}

function calcCurrent(powerW: number): number {
  return powerW / SYSTEM_VOLTAGE_V;
}

function computeCircuitRow(row: CircuitRow): CircuitCalculated {
  const quantity = parseInputSafe(row.quantity);
  const powerW = parseInputSafe(row.powerW);
  const lengthCm = parseInputSafe(row.lengthCm);

  const alerts: string[] = [];
  let status = ComplianceStatus.OK;

  if (quantity < 1 || !Number.isInteger(quantity)) {
    alerts.push("Cantidad debe ser un entero ≥ 1.");
    status = ComplianceStatus.INCOMPLETE;
  }
  if (!isFinitePositive(powerW)) {
    alerts.push("Potencia unitaria debe ser > 0 W.");
    status = ComplianceStatus.INCOMPLETE;
  }
  if (!isFiniteNonNegative(lengthCm)) {
    alerts.push("Longitud debe ser ≥ 0 cm.");
    status = ComplianceStatus.INCOMPLETE;
  }

  if (status === ComplianceStatus.INCOMPLETE) {
    return {
      id: row.id,
      type: row.type,
      quantity: Math.max(0, quantity),
      powerW: Math.max(0, powerW),
      lengthCm: Math.max(0, lengthCm),
      totalPowerW: 0,
      currentA: 0,
      spec: CONDUCTOR_SPECS[row.type],
      voltageDrop: null,
      validation: { status, alerts },
    };
  }

  const totalPowerW = powerW * quantity;
  const currentA = calcCurrent(totalPowerW);
  const spec = CONDUCTOR_SPECS[row.type];
  const voltageDrop = calcVoltageDrop(lengthCm, spec.sectionMm2, currentA, row.type);

  if (currentA > spec.breakerAmperes) {
    alerts.push(
      `RIC 04: Corriente calculada (${currentA.toFixed(2)}A) supera capacidad del disyuntor (${spec.breakerAmperes}A).`
    );
    status = ComplianceStatus.CRITICAL;
  }

  if (voltageDrop.exceeds) {
    const ricRef = row.type === CircuitType.Empalme ? "RIC 10 §empalme" : "RIC 10";
    alerts.push(
      `${ricRef}: Caída de tensión (${voltageDrop.dropPct.toFixed(2)}%) supera el máximo permitido del ${voltageDrop.maxAllowedPct}%.`
    );
    status = ComplianceStatus.CRITICAL;
  }

  if (status === ComplianceStatus.OK && voltageDrop.dropPct > voltageDrop.maxAllowedPct * 0.8) {
    alerts.push(
      `Advertencia: Caída de tensión (${voltageDrop.dropPct.toFixed(2)}%) se aproxima al límite normativo del ${voltageDrop.maxAllowedPct}%.`
    );
    status = ComplianceStatus.WARNING;
  }

  return {
    id: row.id,
    type: row.type,
    quantity,
    powerW,
    lengthCm,
    totalPowerW,
    currentA,
    spec,
    voltageDrop,
    validation: { status, alerts },
  };
}

function computeProjectSummary(circuits: CircuitCalculated[]): ProjectSummary {
  const totalInstalledW = circuits.reduce((sum, c) => sum + c.totalPowerW, 0);
  const maxDemandW = calcMaxDemand(totalInstalledW);
  const totalCurrentA = calcCurrent(maxDemandW);

  const activeAlerts = circuits.filter(
    (c) => c.validation.status !== ComplianceStatus.OK
  ).length;
  const criticalAlerts = circuits.filter(
    (c) => c.validation.status === ComplianceStatus.CRITICAL
  ).length;

  let overallStatus = ComplianceStatus.OK;
  if (criticalAlerts > 0) overallStatus = ComplianceStatus.CRITICAL;
  else if (activeAlerts > 0) overallStatus = ComplianceStatus.WARNING;

  return {
    totalInstalledW,
    maxDemandW,
    totalCurrentA,
    activeAlerts,
    criticalAlerts,
    overallStatus,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// FORMATTING UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

function fmt(value: number, decimals = 2): string {
  return value.toFixed(decimals);
}

function fmtKW(watts: number): string {
  return watts >= 1000
    ? `${(watts / 1000).toFixed(2)} kW`
    : `${watts.toFixed(0)} W`;
}

                unidad: "%",
                limiteNormativo: "≤ 5%",
                cumple: circuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 5.0),
                normativa: "RIC N°4"
              },
              {
                descripcion: "Sección de Conductor",
                valorCalculado: "Según circuito",
                unidad: "mm²",
                limiteNormativo: "≥ Mínimo (Alumb:1.5 / Ench:2.5)",
                cumple: circuits.every(c => c.validation.status !== ComplianceStatus.CRITICAL || !c.validation.alerts.some(a => a.includes("Sección mínima"))),
                normativa: "RIC N°4"
              }
            ]}
          />
          
          {summary.overallStatus !== ComplianceStatus.OK && summary.overallStatus !== ComplianceStatus.INCOMPLETE && (
            <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-lg">
              <h4 className="text-sm font-bold text-red-800 uppercase mb-2">Detalle Infracciones Eléctricas</h4>
              {circuits.filter(c => c.validation.status !== ComplianceStatus.OK && c.validation.status !== ComplianceStatus.INCOMPLETE).map((c, i) => (
                <div key={c.id} className="mb-2 text-sm text-red-700">
                  <span className="font-semibold">Circuito {c.type} ({i+1}):</span> {c.validation.alerts.join(" - ")}
                </div>
              ))}
            </div>
          )}
        </PlanillaTecnica>
      </div>

// ─────────────────────────────────────────────────────────────────────────────
// STATUS VISUAL MAPS (Light Mode HUD Aesthetic)
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "text-emerald-700",
  [ComplianceStatus.WARNING]: "text-amber-700",
  [ComplianceStatus.CRITICAL]: "text-red-650",
  [ComplianceStatus.INCOMPLETE]: "text-slate-400",
};

const STATUS_BG: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "bg-emerald-50 border-emerald-100",
  [ComplianceStatus.WARNING]: "bg-amber-50 border-amber-100",
  [ComplianceStatus.CRITICAL]: "bg-red-50 border-red-100",
  [ComplianceStatus.INCOMPLETE]: "bg-slate-50 border-slate-200",
};

const STATUS_ROW_BG: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "hover:bg-slate-50/50 border-l border-transparent",
  [ComplianceStatus.WARNING]: "bg-amber-50/20 hover:bg-amber-50/40 border-l-2 border-amber-500",
  [ComplianceStatus.CRITICAL]: "bg-red-50/20 hover:bg-red-50/40 border-l-2 border-red-500",
  [ComplianceStatus.INCOMPLETE]: "hover:bg-slate-50/20 border-l border-transparent",
};

const STATUS_LABEL: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "CUMPLE",
  [ComplianceStatus.WARNING]: "ADVERTENCIA",
  [ComplianceStatus.CRITICAL]: "INFRACCIÓN",
  [ComplianceStatus.INCOMPLETE]: "INCOMPLETO",
};

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

interface MetricCardProps {
  label: string;
  value: string;
  sub?: string;
  status?: ComplianceStatus;
  icon: React.ReactNode;
}

function MetricCard({ label, value, sub, status = ComplianceStatus.OK, icon }: MetricCardProps) {
  const color = STATUS_COLORS[status];

  return (
    <div className="relative flex flex-col gap-1 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300">
      <div className="flex items-center gap-2 text-slate-400 text-[9px] font-black uppercase tracking-widest font-sec-mono">
        <span className={color}>{icon}</span>
        {label}
      </div>
      <div className="text-xl font-black font-sec-mono text-slate-800 tracking-tight mt-1">
        {value}
      </div>
      {sub && (
        <div className="text-slate-400 text-[9px] font-bold uppercase tracking-wider font-sec-mono">{sub}</div>
      )}
      {/* LED status indicator */}
      <span
        className={cn(
          "absolute top-4 right-4 w-2 h-2 rounded-full",
          status === ComplianceStatus.OK && "bg-emerald-500",
          status === ComplianceStatus.WARNING && "bg-amber-500 animate-pulse",
          status === ComplianceStatus.CRITICAL && "bg-red-500 animate-pulse",
          status === ComplianceStatus.INCOMPLETE && "bg-slate-300"
        )}
      />
    </div>
  );
}

interface UtilizationBarProps {
  value: number;
  max: number;
  label?: string;
}

function UtilizationBar({ value, max, label }: UtilizationBarProps) {
  const pct = Math.min((value / max) * 100, 100);
  const isWarning = pct > 80;
  const isCritical = pct > 100;

  return (
    <div className="flex flex-col gap-1 min-w-[70px]">
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/60">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            isCritical
              ? "bg-red-500"
              : isWarning
              ? "bg-amber-500"
              : "bg-emerald-500"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      {label && (
        <span className="text-[8px] font-sec-mono text-slate-400 uppercase tracking-widest">{label}</span>
      )}
    </div>
  );
}

interface StatusBadgeProps {
  status: ComplianceStatus;
  compact?: boolean;
}

function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const color = STATUS_COLORS[status];
  const bg = STATUS_BG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border",
        "text-[9px] font-sec-mono font-black uppercase tracking-widest leading-none",
        bg,
        color
      )}
    >
      <span
        className={cn(
          "w-1.5 h-1.5 rounded-full inline-block",
          status === ComplianceStatus.OK && "bg-emerald-500",
          status === ComplianceStatus.WARNING && "bg-amber-500",
          status === ComplianceStatus.CRITICAL && "bg-red-500 animate-pulse",
          status === ComplianceStatus.INCOMPLETE && "bg-slate-400"
        )}
      />
      {!compact && STATUS_LABEL[status]}
    </span>
  );
}

interface TooltipProps {
  content: string;
  children: React.ReactNode;
}

function Tooltip({ content, children }: TooltipProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}
      {visible && (
        <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-3 w-64 px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-[10px] text-slate-100 font-sec-mono shadow-2xl pointer-events-none transition-all leading-normal uppercase">
          {content}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-900" />
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EDITABLE CELL COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

interface EditableCellProps {
  value: string;
  onChange: (val: string) => void;
  type?: "number" | "text";
  min?: string;
  step?: string;
  placeholder?: string;
  invalid?: boolean;
  unit?: string;
}

function EditableCell({
  value,
  onChange,
  type = "number",
  min,
  step,
  placeholder,
  invalid,
  unit,
}: EditableCellProps) {
  return (
    <div className="relative flex items-center gap-1.5 w-full">
      <input
        type={type}
        value={value}
        min={min}
        step={step}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full bg-slate-50 text-right font-sec-mono text-xs py-2 px-3 rounded-xl",
          "outline-none border transition-all duration-200 uppercase",
          invalid
            ? "border-red-300 text-red-700 bg-red-50/50"
            : "border-slate-200 text-slate-800 focus:border-slate-900 focus:bg-white"
        )}
      />
      {unit && (
        <span className="text-slate-400 text-[9px] font-bold tracking-wider shrink-0 font-sec-mono">{unit}</span>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CIRCUIT TABLE ROW
// ─────────────────────────────────────────────────────────────────────────────

interface CircuitTableRowProps {
  row: CircuitRow;
  calculated: CircuitCalculated;
  onUpdate: (id: string, field: keyof CircuitRow, value: string) => void;
  onRemove: (id: string) => void;
  index: number;
}

function CircuitTableRow({ row, calculated, onUpdate, onRemove, index }: CircuitTableRowProps) {
  const { validation, totalPowerW, currentA, spec, voltageDrop } = calculated;
  const rowBg = STATUS_ROW_BG[validation.status];

  const qtyInvalid = parseInputSafe(row.quantity) < 1;
  const pwrInvalid = parseInputSafe(row.powerW) <= 0;
  const lenInvalid = parseInputSafe(row.lengthCm) < 0;

  return (
    <tr className={cn("transition-all duration-300 border-b border-slate-100", rowBg)}>
      {/* # */}
      <td className="px-4 py-3 text-center">
        <span className="text-slate-400 text-xs font-sec-mono">{index + 1}</span>
      </td>

      {/* Tipo */}
      <td className="px-4 py-3">
        <select
          value={row.type}
          onChange={(e) => onUpdate(row.id, "type", e.target.value)}
          className="bg-white border border-slate-200 text-slate-800 text-xs font-sec-mono rounded-xl px-3 py-2 w-full focus:border-slate-900 outline-none uppercase appearance-none"
        >
          {Object.values(CircuitType).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </td>

      {/* Cantidad */}
      <td className="px-2 py-3 w-24">
        <EditableCell
          value={row.quantity}
          onChange={(v) => onUpdate(row.id, "quantity", v)}
          min="1"
          step="1"
          placeholder="1"
          invalid={qtyInvalid && row.quantity !== ""}
        />
      </td>

      {/* Potencia */}
      <td className="px-2 py-3 w-32">
        <EditableCell
          value={row.powerW}
          onChange={(v) => onUpdate(row.id, "powerW", v)}
          min="1"
          step="1"
          placeholder="100"
          invalid={pwrInvalid && row.powerW !== ""}
          unit="W"
        />
      </td>

      {/* Longitud */}
      <td className="px-2 py-3 w-32">
        <EditableCell
          value={row.lengthCm}
          onChange={(v) => onUpdate(row.id, "lengthCm", v)}
          min="0"
          step="10"
          placeholder="1500"
          invalid={lenInvalid && row.lengthCm !== ""}
          unit="cm"
        />
      </td>

      {/* Potencia Total */}
      <td className="px-4 py-3 text-right">
        <span className="text-slate-700 font-sec-mono text-xs tabular-nums font-bold">
          {validation.status !== ComplianceStatus.INCOMPLETE
            ? fmtKW(totalPowerW)
            : "—"}
        </span>
      </td>

      {/* Corriente */}
      <td className="px-4 py-3 text-right">
        {validation.status !== ComplianceStatus.INCOMPLETE ? (
          <div className="flex flex-col items-end gap-1.5">
            <span
              className={cn(
                "font-sec-mono text-xs tabular-nums font-bold",
                currentA > spec.breakerAmperes ? "text-red-650" : "text-slate-700"
              )}
            >
              {fmt(currentA)} A
            </span>
            <UtilizationBar
              value={currentA}
              max={spec.breakerAmperes}
              label={`/${spec.breakerAmperes}A`}
            />
          </div>
        ) : (
          <span className="text-slate-400 font-sec-mono text-xs">—</span>
        )}
      </td>

      {/* Sección */}
      <td className="px-4 py-3 text-center">
        <Tooltip content={`RIC 04: Sección mínima de cobre para circuitos tipo [${row.type}].`}>
          <span className="text-amber-800 font-sec-mono text-xs bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md cursor-help font-bold">
            <Lock size={10} className="inline mr-1 text-amber-600/50" /> {spec.sectionMm2} mm²
          </span>
        </Tooltip>
      </td>

      {/* Disyuntor */}
      <td className="px-4 py-3 text-center">
        <Tooltip content={`RIC 04: Capacidad nominal de disyuntor recomendada para circuitos de [${row.type}].`}>
          <span className="text-slate-700 font-sec-mono text-xs bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md cursor-help font-bold">
            <Lock size={10} className="inline mr-1 text-slate-400" /> {spec.breakerLabel}
          </span>
        </Tooltip>
      </td>

      {/* Caída de Tensión */}
      <td className="px-4 py-3 text-right">
        {voltageDrop ? (
          <div className="flex flex-col items-end gap-1.5">
            <span
              className={cn(
                "font-sec-mono text-xs tabular-nums font-bold",
                voltageDrop.exceeds ? "text-red-500" : "text-slate-700"
              )}
            >
              {fmt(voltageDrop.dropPct)}%
            </span>
            <UtilizationBar
              value={voltageDrop.dropPct}
              max={voltageDrop.maxAllowedPct}
              label={`LÍM ${voltageDrop.maxAllowedPct}%`}
            />
          </div>
        ) : (
          <span className="text-slate-400 font-sec-mono text-xs">—</span>
        )}
      </td>

      {/* Estado SEC */}
      <td className="px-4 py-3">
        {validation.alerts.length > 0 ? (
          <Tooltip content={validation.alerts.join(" || ")}>
            <div className="cursor-help inline-block">
              <StatusBadge status={validation.status} />
            </div>
          </Tooltip>
        ) : (
          <StatusBadge status={validation.status} />
        )}
      </td>

      {/* Eliminar */}
      <td className="px-3 py-3 text-center">
        <button
          onClick={() => onRemove(row.id)}
          className="text-slate-400 hover:text-red-500 hover:scale-110 active:scale-95 transition-all duration-200 text-lg leading-none font-bold p-1 cursor-pointer"
          aria-label="Eliminar circuito"
        >
          <Trash2 size={14} />
        </button>
      </td>
    </tr>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ID GENERATOR
// ─────────────────────────────────────────────────────────────────────────────

let _rowCounter = 0;
function generateRowId(): string {
  _rowCounter += 1;
  return `circuit_${Date.now()}_${_rowCounter}`;
}

function createEmptyRow(type: CircuitType = CircuitType.Iluminacion): CircuitRow {
  return {
    id: generateRowId(),
    type,
    quantity: "",
    powerW: "",
    lengthCm: "",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function CuadroCargasSEC({ projectId }: { projectId?: string }) {
  const [activeTab, setActiveTab] = useState<"cargas" | "proyecto" | "reglas">("cargas");
  const [projectInfo, setProjectInfo] = useState<ProjectInfo>({
    nombre: "EDIFICIO DE AUDITORÍA ALPHA",
    propietario: "SOPORTE INDUSTRIAL SA",
    profesional: "ING. JONATHAN VALDÉS",
    ubicacion: "METROPOLITANA / SANTIAGO",
  });

  const [rows, setRows] = useState<CircuitRow[]>([]);

  // ── Portfolio state ──────────────────────────────────────────────────────
  const [portfolioProjects, setPortfolioProjects] = useState<PortfolioProject[]>([]);
  const [linkedProjectId, setLinkedProjectId] = useState<string>("");
  const [originalFilas, setOriginalFilas] = useState<FilaCargas[]>([]);
  const [syncStatus, setSyncStatus] = useState<"idle" | "success" | "error">("idle");

  // Load from localStorage on mount safely
  useEffect(() => {
    if (projectId) {
      handleLinkProject(projectId);
      return;
    }

    const savedRows = localStorage.getItem("sec_cargas_rows");
    const savedProj = localStorage.getItem("sec_cargas_project");
    if (savedRows) {
      try {
        setRows(JSON.parse(savedRows));
      } catch (e) {
        console.error(e);
      }
    } else {
      setRows([
        { ...createEmptyRow(CircuitType.Iluminacion), quantity: "4", powerW: "60", lengthCm: "1500" },
        { ...createEmptyRow(CircuitType.EnchufesNormales), quantity: "6", powerW: "200", lengthCm: "2000" },
        { ...createEmptyRow(CircuitType.Empalme), quantity: "1", powerW: "4000", lengthCm: "300" },
      ]);
    }
    if (savedProj) {
      try {
        setProjectInfo(JSON.parse(savedProj));
      } catch (e) {
        console.error(e);
      }
    }

    try {
      const raw = localStorage.getItem("mock_projects");
      if (raw) {
        const parsed = JSON.parse(raw) as PortfolioProject[];
        setPortfolioProjects(Array.isArray(parsed) ? parsed : []);
      }
    } catch {
      // degrade gracefully
    }
  }, [projectId]);

  const handleLinkProject = useCallback((projectId: string) => {
    setLinkedProjectId(projectId);
    setSyncStatus("idle");
    if (!projectId) return;

    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (!raw) return;
      const detail = JSON.parse(raw) as ProjectDetailRecord;
      const filas: FilaCargas[] = Array.isArray(detail.cuadroCargas) ? detail.cuadroCargas : [];

      setOriginalFilas(filas);
      const mapped = filas.map(filaToCircuitRow);
      setRows(mapped);
      localStorage.setItem("sec_cargas_rows", JSON.stringify(mapped));

      setProjectInfo(prev => ({
        ...prev,
        nombre: detail.nombre ?? prev.nombre,
        propietario: detail.mandante ?? prev.propietario,
        ubicacion: detail.region ?? prev.ubicacion,
      }));
    } catch (err) {
      console.error("[CuadroCargasSEC] Error loading project data:", err);
    }
  }, []);

  const handleSyncToProject = useCallback(() => {
    if (!linkedProjectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${linkedProjectId}`);
      if (!raw) { setSyncStatus("error"); return; }
      const detail = JSON.parse(raw) as ProjectDetailRecord;

      const originMap = new Map<string, FilaCargas>(
        originalFilas.map(f => [f.id, f])
      );

      const updatedFilas: FilaCargas[] = rows.map(row =>
        circuitRowToFila(row, originMap.get(row.id))
      );

      const updated: ProjectDetailRecord = { ...detail, cuadroCargas: updatedFilas };
      localStorage.setItem(`project_data_${linkedProjectId}`, JSON.stringify(updated));
      setOriginalFilas(updatedFilas);
      setSyncStatus("success");
      setTimeout(() => setSyncStatus("idle"), 2500);
    } catch (err) {
      console.error("[CuadroCargasSEC] Error syncing project data:", err);
      setSyncStatus("error");
      setTimeout(() => setSyncStatus("idle"), 3000);
    }
  }, [linkedProjectId, rows, originalFilas]);

  const saveRows = (newRows: CircuitRow[]) => {
    setRows(newRows);
    localStorage.setItem("sec_cargas_rows", JSON.stringify(newRows));
  };

  const saveProjectInfo = (newProj: ProjectInfo) => {
    setProjectInfo(newProj);
    localStorage.setItem("sec_cargas_project", JSON.stringify(newProj));
  };

  const { calculatedCircuits, summary, rawAudit } = useMemo(() => {
    // 1. Prepare engine input
    const engineInput = {
      id: "main-tablero",
      type: "DISTRIBUCION" as const,
      phases: 1 as const,
      circuits: rows.map(r => ({
        id: r.id,
        type: r.type === "Iluminación" ? "ALUMBRADO" : "ENCHUFES",
        powerWatts: parseInputSafe(r.powerW) * parseInputSafe(r.quantity),
        lengthMeters: parseInputSafe(r.lengthCm) / 100,
        location: "INTERIOR" as const,
        phases: 1 as const
      }))
    };

    // 2. Run Autonomous Engine
    const audit = ElectricalEngine.auditTablero(engineInput as any);

    // 3. Map back to UI format
    const calcCircs = rows.map(r => {
      const q = parseInputSafe(r.quantity);
      const p = parseInputSafe(r.powerW);
      const l = parseInputSafe(r.lengthCm);
      const invalid = q < 1 || p <= 0 || l < 0;

      const comp = audit.computedTablero.circuits.find(c => c.id === r.id);
      const res = audit.circuitResults.find(c => c.circuitId === r.id);

      if (invalid || !comp || !res) {
        return {
          id: r.id, type: r.type, quantity: Math.max(0, q), powerW: Math.max(0, p), lengthCm: Math.max(0, l),
          totalPowerW: 0, currentA: 0,
          spec: CONDUCTOR_SPECS[r.type],
          voltageDrop: null,
          validation: { status: ComplianceStatus.INCOMPLETE, alerts: ["Datos incompletos"] }
        };
      }

      return {
        id: r.id, type: r.type, quantity: q, powerW: p, lengthCm: l,
        totalPowerW: comp.powerWatts,
        currentA: res.currentIn,
        spec: { sectionMm2: comp.sectionMm2, breakerLabel: comp.disyuntorAmp + "A", breakerAmperes: comp.disyuntorAmp },
        voltageDrop: {
          deltaV: 0, dropPct: res.voltageDropPercent, maxAllowedPct: 3, exceeds: res.voltageDropPercent > 3
        },
        validation: {
          status: res.voltageDropPercent > 3 ? ComplianceStatus.CRITICAL : ComplianceStatus.OK,
          alerts: res.voltageDropPercent > 3 ? ["Caída de tensión > 3%"] : []
        }
      };
    });

    const summ = {
      totalInstalledW: audit.potenciaTotalWatts,
      maxDemandW: audit.potenciaDemandadaWatts,
      totalCurrentA: audit.corrienteTotalAmp,
      activeAlerts: audit.warnings.length,
      criticalAlerts: audit.warnings.length,
      overallStatus: audit.isValid ? ComplianceStatus.OK : ComplianceStatus.CRITICAL
    };

    return { calculatedCircuits: calcCircs, summary: summ, rawAudit: audit };
  }, [rows]);

  const handleUpdateRow = useCallback(
    (id: string, field: keyof CircuitRow, value: string) => {
      setRows((prev) => {
        const next = prev.map((row) => (row.id === id ? { ...row, [field]: value } : row));
        localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const handleAddRow = useCallback(() => {
    setRows((prev) => {
      const next = [...prev, createEmptyRow()];
      localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
      return next;
    });
  }, []);

  const handleRemoveRow = useCallback((id: string) => {
    setRows((prev) => {
      const next = prev.filter((r) => r.id !== id);
      localStorage.setItem("sec_cargas_rows", JSON.stringify(next));
      return next;
    });
  }, []);

  const handleExportPDF = async () => {
    try {
      const { jsPDF } = await import("jspdf");
      await import("jspdf-autotable");
      const doc = new jsPDF();

      doc.setFont("Helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(27, 54, 93); // Navy industrial
      doc.text("PLANILLA DE INSTALACIONES ELÉCTRICAS — SEC CHILE", 14, 20);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("REGULACIÓN: REGLAMENTO DE SEGURIDAD SEC (PLIEGOS RIC)", 14, 26);
      doc.text(`TIPO DE INSTALACIÓN: MONOFÁSICO 220V // FECHA: ${new Date().toLocaleDateString()}`, 14, 31);

      doc.setDrawColor(226, 6, 19); // Red Accent
      doc.setLineWidth(0.5);
      doc.line(14, 35, 196, 35);

      doc.setFontSize(9);
      doc.setFont("Helvetica", "bold");
      doc.setTextColor(50, 60, 80);
      doc.text("DATOS DE LA INSTALACIÓN:", 14, 43);
      
      doc.setFont("Helvetica", "normal");
      doc.text(`Nombre Proyecto: ${projectInfo.nombre.toUpperCase()}`, 14, 48);
      doc.text(`Propietario / Mandante: ${projectInfo.propietario.toUpperCase()}`, 14, 53);
      doc.text(`Profesional a Cargo: ${projectInfo.profesional.toUpperCase()}`, 110, 48);
      doc.text(`Dirección / Ubicación: ${projectInfo.ubicacion.toUpperCase()}`, 110, 53);

      doc.setDrawColor(220, 220, 220);
      doc.line(14, 57, 196, 57);

      doc.setFont("Helvetica", "bold");
      doc.text(`Potencia Instalada: ${fmtKW(summary.totalInstalledW)}`, 14, 64);
      doc.text(`Demanda Máxima (RIC 03): ${fmtKW(summary.maxDemandW)}`, 14, 69);
      doc.text(`Corriente Total: ${fmt(summary.totalCurrentA)} A`, 110, 64);
      doc.text(`Estado Cumplimiento: ${STATUS_LABEL[summary.overallStatus]}`, 110, 69);

      doc.setDrawColor(226, 6, 19);
      doc.line(14, 73, 196, 73);

      const tableRows: string[][] = [];
      calculatedCircuits.forEach((c, index) => {
        tableRows.push([
          (index + 1).toString(),
          c.type.toUpperCase(),
          c.quantity.toString(),
          `${c.powerW} W`,
          `${c.lengthCm} cm`,
          fmtKW(c.totalPowerW),
          `${fmt(c.currentA)} A`,
          `${c.spec.sectionMm2} mm2`,
          c.spec.breakerLabel,
          c.voltageDrop ? `${fmt(c.voltageDrop.dropPct)}%` : "—",
          STATUS_LABEL[c.validation.status]
        ]);
      });

      const tableHeaders = [["#", "Uso Circuito", "Cant", "P. Unit", "Longitud", "P. Inst", "Corr", "Secc", "Disyuntor", "D. Volt", "Cumple"]];

      (doc as any).autoTable({
        head: tableHeaders,
        body: tableRows,
        startY: 78,
        theme: "grid",
        headStyles: { fillColor: [27, 54, 93], textColor: [255, 255, 255], fontStyle: "bold" },
        styles: { fontSize: 8, font: "Helvetica" }
      });

      doc.save(`Planilla_Cargas_Electricas_${projectInfo.nombre.replace(/\s+/g, "_") || "SEC"}.pdf`);
    } catch (err) {
      console.error("Error generating PDF:", err);
    }
  };

  
  const getMemoPayload = (): ElectricalMemoPayload => ({
    projectName: projectInfo.nombre,
    clientName: projectInfo.propietario,
    location: { lat: "-33.45", lng: "-70.66", address: projectInfo.ubicacion },
    auditResult: rawAudit,
    bomData: [],
    date: new Date().toLocaleDateString()
  });

  const handlePreviewPDF = () => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(getMemoPayload());
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportMemoriaPDF = async () => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(getMemoPayload());
      doc.save(`Memoria_Explicativa_SEC_${projectInfo.nombre.replace(/\s+/g, "_") || "PROY"}.pdf`);
      return;
    } catch (err) { console.error(err); }
  };

  return (
    <div className="relative bg-white text-slate-800 border border-slate-100 rounded-[2.5rem] shadow-premium overflow-hidden min-h-[600px] flex flex-col font-sans">
      
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;600;700;900&family=Barlow:wght@300;400;500;700;900&family=Share+Tech+Mono&display=swap');
        
        .font-sec-mono {
          font-family: 'Share Tech Mono', monospace !important;
        }
        .font-sec-head {
          font-family: 'Barlow Condensed', sans-serif !important;
        }
        .font-sec-body {
          font-family: 'Barlow', sans-serif !important;
        }
      ` }} />

      {/* Fine grid background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(rgba(27,54,93,0.01) 1px, transparent 1px), linear-gradient(90deg, rgba(27,54,93,0.01) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Technical corners */}
      <div className="absolute top-4 left-4 w-12 h-12 border-l border-t border-slate-200 pointer-events-none" />
      <div className="absolute top-4 right-4 w-12 h-12 border-r border-t border-slate-200 pointer-events-none" />
      <div className="absolute bottom-4 left-4 w-12 h-12 border-l border-b border-slate-200 pointer-events-none" />
      <div className="absolute bottom-4 right-4 w-12 h-12 border-r border-b border-slate-200 pointer-events-none" />

      {/* ── TOP BAR ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex items-center justify-between border-b border-slate-100 bg-slate-50/40 px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-engineering-navy rounded flex items-center justify-center font-black text-white text-xl font-sec-head">
            ⚡
          </div>
          <div>
            <div className="font-sec-head font-black text-base tracking-wider text-engineering-navy uppercase">
              Planilla Instalaciones Eléctricas
            </div>
            <div className="font-sec-mono text-[9px] text-slate-400 tracking-[0.15em] uppercase font-bold">
              SEC CHILE // SISTEMA DETERMINÍSTICO DE CARGAS
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* ── Portfolio Project Linker ── */}
          {portfolioProjects.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-[9px] font-sec-mono font-black text-slate-400 uppercase tracking-widest hidden lg:block whitespace-nowrap">
                Vincular:
              </label>
              <select
                value={linkedProjectId}
                onChange={e => handleLinkProject(e.target.value)}
                className="bg-white border border-slate-200 text-slate-700 text-[10px] font-sec-mono rounded-lg px-3 py-2 focus:border-engineering-navy outline-none cursor-pointer max-w-[180px] truncate"
              >
                <option value="">— Portafolio —</option>
                {portfolioProjects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.nombre.length > 22 ? p.nombre.slice(0, 22) + "…" : p.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}
          <span className="bg-slate-100 border border-slate-200 text-engineering-navy font-sec-mono text-[10px] px-3.5 py-1.5 rounded-lg tracking-widest uppercase font-black">
            RIC CHILE
          </span>
        </div>
      </div>

      {/* ── NAVIGATION INTERNAL TABS ────────────────────────────────────────── */}
      <div className="relative z-10 border-b border-slate-100 bg-slate-50/20 flex px-6 overflow-x-auto gap-2">
        {[
          { id: "cargas", label: "Planilla de Cargas ⚡" },
          { id: "proyecto", label: "Datos de Instalación 📋" },
          { id: "reglas", label: "Pliegos Reguladores 📖" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "font-sec-head text-xs font-black tracking-widest uppercase py-3.5 px-6 border-b-2 transition-all cursor-pointer relative",
              activeTab === tab.id
                ? "text-engineering-navy border-engineering-navy bg-slate-100/30"
                : "text-slate-400 border-transparent hover:text-engineering-navy hover:bg-slate-50/50"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="relative z-10 p-6 lg:p-8 flex-1 flex flex-col gap-6 font-sec-body">
        
        {/* ── TAB: PROYECTO (Datos de la Instalación) ────────────────────────── */}
        {activeTab === "proyecto" && (
          <div className="bg-white border border-slate-100 rounded-[1.5rem] p-6 lg:p-8 space-y-6 shadow-sm">
            <h3 className="font-sec-head text-sm font-black tracking-widest text-engineering-navy uppercase flex items-center gap-3">
              Datos Generales de la Instalación
              <span className="flex-1 h-px bg-slate-100" />
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                { id: "nombre", label: "Nombre del Proyecto", placeholder: "Ej. EDIFICIO DE AUDITORÍA ALPHA" },
                { id: "propietario", label: "Propietario / Mandante", placeholder: "Ej. SOPORTE INDUSTRIAL SA" },
                { id: "profesional", label: "Profesional a Cargo", placeholder: "Ej. ING. JONATHAN VALDÉS" },
                { id: "ubicacion", label: "Ubicación / Comuna", placeholder: "Ej. METROPOLITANA / SANTIAGO" },
              ].map((field) => (
                <div key={field.id} className="flex flex-col gap-2">
                  <label className="font-sec-mono text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    value={(projectInfo as any)[field.id]}
                    onChange={(e) => saveProjectInfo({ ...projectInfo, [field.id]: e.target.value })}
                    placeholder={field.placeholder}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-engineering-navy text-slate-800 text-xs font-sec-mono px-4 py-3.5 rounded-xl outline-none transition-all"
                  />
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-6 flex justify-end">
              <button
                onClick={() => setActiveTab("cargas")}
                className="px-6 py-3 bg-engineering-navy hover:bg-engineering-navy/90 text-white font-sec-head text-xs font-black tracking-wider uppercase rounded-xl transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer"
              >
                Ir a Planilla de Cargas →
              </button>
            </div>
          </div>
        )}

        {/* ── TAB: REGLAS (Pliegos Reguladores) ──────────────────────────────── */}
        {activeTab === "reglas" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                code: "RIC 03",
                title: "Factor de Demanda",
                desc: "Primeros 3.000W al 100%. Excedente al 35%. Aplicable a instalaciones habitacionales chilenas.",
              },
              {
                code: "RIC 04",
                title: "Conductores y Protecciones",
                desc: "Secciones mínimas de cobre y disyuntores de seguridad recomendados. Iluminación: 1.5mm²/10A. Enchufes: 2.5mm²/16A. Empalme: 4.0mm²/2x25A.",
              },
              {
                code: "RIC 10",
                title: "Límites Caída Tensión",
                desc: "Máximo 3% de caída para empalmes/alimentadores. Máximo 5% para circuitos interiores. Fórmula: ΔV = (ρ·L·I·2)/S.",
              },
            ].map(({ code, title, desc }) => (
              <div
                key={code}
                className="rounded-2xl border border-slate-150 bg-slate-50/50 p-6 space-y-3 relative shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-engineering-navy font-sec-mono text-[9px] font-black bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                    {code}
                  </span>
                  <span className="text-slate-800 text-xs font-black uppercase tracking-tight font-sec-head">{title}</span>
                </div>
                <p className="text-slate-500 text-[10px] font-bold font-sec-mono uppercase tracking-tight leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── TAB: CARGAS (Main Load Sheet view) ─────────────────────────────── */}
        {activeTab === "cargas" && (
          <>
            {/* Project Quick Header Panel */}
            <div className="bg-slate-50 border border-slate-100 px-5 py-4 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-inner">
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 bg-engineering-red rounded-full animate-pulse" />
                <span className="text-[10px] font-sec-mono uppercase text-slate-400 tracking-widest font-black">
                  Proyecto Activo:
                </span>
                <span className="text-engineering-navy font-sec-mono font-black text-xs uppercase tracking-wider">
                  {projectInfo.nombre || "SIN NOMBRE"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-sec-mono text-slate-400 uppercase tracking-wider font-bold">
                <span>Comuna: <span className="text-slate-600 font-black">{projectInfo.ubicacion || "SANTIAGO"}</span></span>
                <span>//</span>
                <span>Responsable: <span className="text-slate-600 font-black">{projectInfo.profesional || "—"}</span></span>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <MetricCard
                label="Potencia Instalada"
                value={fmtKW(summary.totalInstalledW)}
                sub={`${rows.length} circuito${rows.length !== 1 ? "s" : ""} activo${rows.length !== 1 ? "s" : ""}`}
                icon={<Layers size={14} />}
                status={ComplianceStatus.OK}
              />
              <MetricCard
                label="Demanda Máx (RIC 03)"
                value={fmtKW(summary.maxDemandW)}
                sub={
                  summary.totalInstalledW > DEMAND_THRESHOLD_W
                    ? `FD: 3kW×100% + exc×35%`
                    : `FD: 100%`
                }
                icon={<Gauge size={14} />}
                status={ComplianceStatus.OK}
              />
              <MetricCard
                label="Corriente Total"
                value={`${fmt(summary.totalCurrentA)} A`}
                sub="I = P_demanda / 220V"
                icon={<Activity size={14} />}
                status={ComplianceStatus.OK}
              />
              <MetricCard
                label="Alertas Activas"
                value={`${summary.activeAlerts}`}
                sub={`${summary.criticalAlerts} crítica${summary.criticalAlerts !== 1 ? "s" : ""}`}
                status={
                  summary.criticalAlerts > 0
                    ? ComplianceStatus.CRITICAL
                    : summary.activeAlerts > 0
                    ? ComplianceStatus.WARNING
                    : ComplianceStatus.OK
                }
                icon={<AlertTriangle size={14} />}
              />
              <MetricCard
                label="Cumplimiento SEC"
                value={
                  summary.activeAlerts === 0
                    ? "100%"
                    : `${Math.round(
                        ((rows.length - summary.activeAlerts) / Math.max(rows.length, 1)) * 100
                      )}%`
                }
                sub="Circuitos aprobados"
                status={summary.overallStatus}
                icon={<ShieldCheck size={14} />}
              />
            </div>

            {/* Critical Alerts list */}
            {summary.criticalAlerts > 0 && (
              <div className="rounded-2xl border border-red-100 bg-red-50/50 px-6 py-4 flex flex-col gap-3">
                <div className="flex items-center gap-3 text-red-750 text-xs font-black uppercase tracking-widest">
                  <span className="w-2 h-2 rounded-full bg-red-650 inline-block animate-pulse" />
                  {summary.criticalAlerts} Infracción{summary.criticalAlerts > 1 ? "es" : ""} Normativa SEC Detectada{summary.criticalAlerts > 1 ? "s" : ""}
                </div>
                <div className="flex flex-col gap-2">
                  {calculatedCircuits
                    .filter((c) => c.validation.status === ComplianceStatus.CRITICAL)
                    .flatMap((c) =>
                      c.validation.alerts.map((alert, i) => (
                        <div
                          key={`${c.id}-alert-${i}`}
                          className="text-xs font-sec-mono text-red-700/80 flex items-start gap-2.5"
                        >
                          <span className="text-red-500 shrink-0 font-bold">►</span>
                          <span className="uppercase text-[10px] tracking-wider leading-relaxed">
                            <span className="text-red-650 mr-1.5 font-bold">[{c.type}]</span>
                            {alert}
                          </span>
                        </div>
                      ))
                    )}
                </div>
              </div>
            )}

            {/* Circuit Table Spread */}
            <div className="rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/30">
                <div className="flex items-center gap-3">
                  <span className="text-engineering-navy text-[10px] font-black uppercase tracking-widest font-sec-mono">
                    ▸ Matriz de Cargas y Circuitos
                  </span>
                  <span className="text-slate-350 text-xs font-sec-mono">|</span>
                  <span className="text-slate-400 text-[9px] font-sec-mono font-black uppercase tracking-wider">
                    {rows.length} Circuito{rows.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-[9px] font-sec-mono font-black text-slate-400 hidden sm:flex tracking-widest uppercase">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Cumple
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Advertencia
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    Infracción
                  </span>
                </div>
              </div>

              {/* Table scroll box */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm" style={{ minWidth: "1200px" }}>
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/40">
                      {[
                        { label: "#", tip: null },
                        { label: "Uso / Destino Circuito", tip: "Categoría de consumo eléctrico regulado por pliegos RIC." },
                        { label: "Cantidad centros", tip: "Número de puntos de consumo o centros activos conectados." },
                        { label: "Pot. Centro", tip: "Carga unitaria por centro (iluminación, enchufe, fuerza) en Watts." },
                        { label: "Long. Tramo", tip: "Longitud de la canalización desde el tablero en centímetros." },
                        { label: "P. Instalada", tip: "Potencia Total = Potencia Centro × Cantidad." },
                        { label: "Corriente", tip: "Corriente de diseño I = Potencia / 220V." },
                        { label: "Sección Conductor", tip: "Sección nominal de cobre mínima normada según RIC 04." },
                        { label: "Disyuntor Recom.", tip: "Disyuntor comercial sugerido con factor de seguridad RIC 04." },
                        { label: "Caída ΔV%", tip: "Pérdida de tensión máxima: 3% alimentador / 5% interior (RIC 10)." },
                        { label: "Auditoría", tip: "Validación automática de caídas de tensión y disyuntores." },
                        { label: "", tip: null },
                      ].map(({ label, tip }, idx) => (
                        <th
                          key={idx}
                          className="px-4 py-3 text-left text-[9px] font-sec-mono font-black text-slate-400 uppercase tracking-widest whitespace-nowrap"
                        >
                          {tip ? (
                            <Tooltip content={tip}>
                              <span className="cursor-help border-b border-dotted border-slate-300 pb-0.5">
                                {label}
                              </span>
                            </Tooltip>
                          ) : (
                            label
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 bg-white">
                    {calculatedCircuits.map((calc, index) => {
                      const row = rows.find((r) => r.id === calc.id)!;
                      return (
                        <CircuitTableRow
                          key={calc.id}
                          row={row}
                          calculated={calc}
                          onUpdate={handleUpdateRow}
                          onRemove={handleRemoveRow}
                          index={index}
                        />
                      );
                    })}

                    {rows.length === 0 && (
                      <tr>
                        <td
                          colSpan={12}
                          className="px-6 py-16 text-center text-slate-400 font-sec-mono text-xs uppercase tracking-widest font-black animate-pulse bg-white"
                        >
                          Sin circuitos registrados. Presiona "Agregar Circuito" para iniciar el diseño.
                        </td>
                      </tr>
                    )}
                  </tbody>

                  {/* Table Footer totals */}
                  {rows.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-slate-200 bg-slate-50/50">
                        <td colSpan={5} className="px-4 py-3">
                          <span className="text-engineering-navy text-[10px] font-sec-mono font-black uppercase tracking-widest">
                            Totales Consolidados
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-engineering-navy font-sec-mono text-xs font-black tabular-nums">
                            {fmtKW(summary.totalInstalledW)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-engineering-navy font-sec-mono text-xs font-black tabular-nums">
                            {fmt(summary.totalCurrentA)} A
                          </span>
                        </td>
                        <td colSpan={5} className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="text-slate-400 text-[10px] font-sec-mono uppercase tracking-wider font-bold">
                              Demanda máx. (RIC 03):
                            </span>
                            <span className="text-engineering-navy font-sec-mono text-xs font-black">
                              {fmtKW(summary.maxDemandW)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Table bottom controls */}
              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/30 flex flex-wrap gap-4 items-center justify-between">
                {/* Left group */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleAddRow}
                    className="
                      flex items-center gap-2 px-5 py-3.5 rounded-xl border
                      border-slate-200 text-slate-700 bg-white
                      hover:bg-slate-50 hover:text-slate-900
                      text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all duration-200
                      focus:outline-none cursor-pointer hover:scale-105 active:scale-95
                    "
                  >
                    <Plus size={14} />
                    Agregar Circuito
                  </button>

                  {/* Sync to Portfolio button */}
                  {linkedProjectId && (
                    <button
                      onClick={handleSyncToProject}
                      className={cn(
                        "flex items-center gap-2 px-5 py-3.5 rounded-xl border text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all duration-200 focus:outline-none cursor-pointer hover:scale-105 active:scale-95",
                        syncStatus === "success"
                          ? "border-emerald-200 text-emerald-700 bg-emerald-50"
                          : syncStatus === "error"
                          ? "border-red-200 text-red-700 bg-red-50"
                          : "border-transparent text-white bg-engineering-navy hover:bg-engineering-navy/90"
                      )}
                    >
                      <span className="text-base leading-none mr-1.5">
                        {syncStatus === "success" ? "✓" : syncStatus === "error" ? "✗" : "↑"}
                      </span>
                      {syncStatus === "success"
                        ? "Sincronizado"
                        : syncStatus === "error"
                        ? "Error al Sincronizar"
                        : "Sincronizar con Proyecto"}
                    </button>
                  )}
                </div>

                {/* Right group */}
                {rows.length > 0 && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleExportMemoriaPDF}
                      className="
                        flex items-center gap-2.5 px-5 py-3.5 rounded-xl border
                        border-engineering-navy text-engineering-navy bg-white
                        hover:bg-engineering-navy hover:text-white
                        text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all duration-200
                        focus:outline-none cursor-pointer hover:scale-105 active:scale-95
                      "
                    >
                      <FileDown size={14} />
                      Exportar Memoria
                    </button>
                    <button
                      onClick={handlePreviewPDF}
                      className="
                        flex items-center gap-2.5 px-5 py-3.5 rounded-xl border
                        border-engineering-navy bg-engineering-navy text-white
                        hover:bg-engineering-navy/90
                        text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all duration-200
                        focus:outline-none cursor-pointer hover:scale-105 active:scale-95
                      "
                    >
                      <Eye size={14} />
                      Previsualizar
                    </button>
                    <button
                      onClick={handleExportPDF}
                      className="
                        flex items-center gap-2.5 px-5 py-3.5 rounded-xl border
                        border-slate-200 text-slate-600 bg-white
                        hover:bg-slate-50 hover:text-slate-800
                        text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all duration-200
                        focus:outline-none cursor-pointer hover:scale-105 active:scale-95
                      "
                    >
                      <FileDown size={14} />
                      Exportar Planilla PDF
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <div className="mt-8">
          <PlanillaTecnica
            titulo="Memoria de Cálculo Eléctrico"
            especialidad="electrico"
            normativa="RIC N°4 — SEC"
            proyectista={isToolMode ? "Usuario Local" : "Proyectista ObraPro"}
          >
            <TablaResultados
              titulo="Resultados de Validación Normativa"
              resultados={[
                {
                  descripcion: "Caída de Tensión Circuito Terminal",
                  valorCalculado: calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).length > 0 ? Math.max(...calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).map(c => c.voltageDrop!.dropPct)).toFixed(2) : "Pendiente",
                  unidad: "%",
                  limiteNormativo: "≤ 3%",
                  cumple: calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).length > 0 && calculatedCircuits.filter(c => c.type !== CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 3.0),
                  normativa: "RIC N°4"
                },
                {
                  descripcion: "Caída de Tensión Total (desde empalme)",
                  valorCalculado: calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).length > 0 ? Math.max(...calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).map(c => c.voltageDrop!.dropPct)).toFixed(2) : "Pendiente",
                  unidad: "%",
                  limiteNormativo: "≤ 5%",
                  cumple: calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).length > 0 ? calculatedCircuits.filter(c => c.type === CircuitType.Empalme && c.voltageDrop).every(c => c.voltageDrop!.dropPct <= 5.0) : false,
                  normativa: "RIC N°4"
                },
                {
                  descripcion: "Sección de Conductor",
                  valorCalculado: "Según circuito",
                  unidad: "mm²",
                  limiteNormativo: "≥ Mínimo (Alumb:1.5 / Ench:2.5)",
                  cumple: calculatedCircuits.length > 0 && calculatedCircuits.every(c => c.validation.status !== ComplianceStatus.CRITICAL || !c.validation.alerts.some(a => a.includes("Sección mínima"))),
                  normativa: "RIC N°4"
                }
              ]}
            />
            
            {summary.overallStatus !== ComplianceStatus.OK && summary.overallStatus !== ComplianceStatus.INCOMPLETE && (
              <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-lg">
                <h4 className="text-sm font-bold text-red-800 uppercase mb-2">Detalle Infracciones Eléctricas</h4>
                {calculatedCircuits.filter(c => c.validation.status !== ComplianceStatus.OK && c.validation.status !== ComplianceStatus.INCOMPLETE).map((c, i) => (
                  <div key={c.id} className="mb-2 text-sm text-red-700">
                    <span className="font-semibold">Circuito {c.type} ({i+1}):</span> {c.validation.alerts.join(" - ")}
                  </div>
                ))}
              </div>
            )}
          </PlanillaTecnica>
        </div>

        {/* ── FOOTER ──────────────────────────────────────────────────────── */}
        <footer className="flex flex-col sm:flex-row items-center justify-between text-[8px] font-sec-mono font-black text-slate-400 border-t border-slate-100 pt-4 uppercase tracking-widest gap-2">
          <span>Estudios MVP · Planilla Especialidades Eléctricas · Monofásico 220V</span>
          <span>Reglamento de Seguridad SEC Chile · Pliegos RIC Vigentes</span>
        </footer>

      </div>
    </div>
  );
}
