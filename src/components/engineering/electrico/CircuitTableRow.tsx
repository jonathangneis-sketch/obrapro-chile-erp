"use client";

import React, { useState } from "react";
import { Lock, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CircuitType, ComplianceStatus, CircuitRow, CircuitCalculated, DUCTO_OPTIONS } from "@/hooks/useElectricalState";

// ─── Constants and Styles ────────────────────────────────────────────────────

const STATUS_ROW_BG: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "hover:bg-slate-50/50 border-l border-transparent",
  [ComplianceStatus.WARNING]: "bg-amber-50/20 hover:bg-amber-50/40 border-l-2 border-amber-500",
  [ComplianceStatus.CRITICAL]: "bg-red-50/20 hover:bg-red-50/40 border-l-2 border-red-500",
  [ComplianceStatus.INCOMPLETE]: "hover:bg-slate-50/20 border-l border-transparent",
};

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

const STATUS_LABEL: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "CUMPLE",
  [ComplianceStatus.WARNING]: "ADVERTENCIA",
  [ComplianceStatus.CRITICAL]: "INFRACCIÓN",
  [ComplianceStatus.INCOMPLETE]: "INCOMPLETO",
};

// ─── Format Helpers ─────────────────────────────────────────────────────────

function fmt(value: number, decimals = 2): string {
  return value.toFixed(decimals);
}

function fmtKW(watts: number): string {
  return watts >= 1000 ? `${(watts / 1000).toFixed(2)} kW` : `${watts.toFixed(0)} W`;
}

function parseInputSafe(raw: string): number {
  const n = parseFloat(raw);
  return Number.isNaN(n) ? -1 : n;
}

// ─── Subcomponents ──────────────────────────────────────────────────────────

function StatusBadge({ status, compact = false }: { status: ComplianceStatus; compact?: boolean }) {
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

function UtilizationBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = Math.min((value / max) * 100, 100);
  const isWarning = pct > 80;
  const isCritical = pct > 100;

  return (
    <div className="flex flex-col gap-1 min-w-[70px]">
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/60">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            isCritical ? "bg-red-500" : isWarning ? "bg-amber-500" : "bg-emerald-500"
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

function Tooltip({ content, children }: { content: string; children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative inline-flex" onMouseEnter={() => setVisible(true)} onMouseLeave={() => setVisible(false)}>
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

function EditableCell({
  value, onChange, type = "number", min, step, placeholder, invalid, unit
}: {
  value: string; onChange: (val: string) => void; type?: "number" | "text";
  min?: string; step?: string; placeholder?: string; invalid?: boolean; unit?: string;
}) {
  return (
    <div className="relative flex items-center gap-1.5 w-full">
      <input
        type={type} value={value} min={min} step={step} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full bg-slate-50 text-right font-sec-mono text-xs py-2 px-3 rounded-xl",
          "outline-none border transition-all duration-200 uppercase",
          invalid ? "border-red-300 text-red-700 bg-red-50/50" : "border-slate-200 text-slate-800 focus:border-slate-900 focus:bg-white"
        )}
      />
      {unit && (
        <span className="text-slate-400 text-[9px] font-bold tracking-wider shrink-0 font-sec-mono">{unit}</span>
      )}
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export interface CircuitTableRowProps {
  row: CircuitRow;
  calculated: CircuitCalculated;
  onUpdate: (id: string, field: keyof CircuitRow, value: string) => void;
  onRemove: (id: string) => void;
  index: number;
}

export function CircuitTableRow({ row, calculated, onUpdate, onRemove, index }: CircuitTableRowProps) {
  const { validation, totalPowerW, currentA, spec, voltageDrop } = calculated;
  const rowBg = STATUS_ROW_BG[validation.status];

  const qtyInvalid = parseInputSafe(row.quantity) < 1;
  const pwrInvalid = parseInputSafe(row.powerW) <= 0;
  const lenInvalid = parseInputSafe(row.lengthCm) < 0;

  return (
    <tr className={cn("transition-all duration-300 border-b border-slate-100", rowBg)}>
      <td className="px-4 py-3 text-center">
        <span className="text-slate-400 text-xs font-sec-mono">{index + 1}</span>
      </td>

      <td className="px-4 py-3">
        <select
          value={row.type}
          onChange={(e) => onUpdate(row.id, "type", e.target.value)}
          className="bg-white border border-slate-200 text-slate-800 text-xs font-sec-mono rounded-xl px-3 py-2 w-full focus:border-slate-900 outline-none uppercase appearance-none"
        >
          {Object.values(CircuitType).map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </td>

      <td className="px-2 py-3 w-24">
        <EditableCell
          value={row.quantity} onChange={(v) => onUpdate(row.id, "quantity", v)}
          min="1" step="1" placeholder="1" invalid={qtyInvalid && row.quantity !== ""}
        />
      </td>

      <td className="px-2 py-3 w-32">
        <EditableCell
          value={row.powerW} onChange={(v) => onUpdate(row.id, "powerW", v)}
          min="1" step="1" placeholder="100" invalid={pwrInvalid && row.powerW !== ""} unit="W"
        />
      </td>

      <td className="px-2 py-3 w-32">
        <EditableCell
          value={row.lengthCm} onChange={(v) => onUpdate(row.id, "lengthCm", v)}
          min="0" step="10" placeholder="1500" invalid={lenInvalid && row.lengthCm !== ""} unit="cm"
        />
      </td>

      <td className="px-4 py-3 text-right">
        <span className="text-slate-700 font-sec-mono text-xs tabular-nums font-bold">
          {validation.status !== ComplianceStatus.INCOMPLETE ? fmtKW(totalPowerW) : "—"}
        </span>
      </td>

      <td className="px-4 py-3 text-right">
        {validation.status !== ComplianceStatus.INCOMPLETE ? (
          <div className="flex flex-col items-end gap-1.5">
            <span className={cn("font-sec-mono text-xs tabular-nums font-bold", currentA > spec.breakerAmperes ? "text-red-650" : "text-slate-700")}>
              {fmt(currentA)} A
            </span>
            <UtilizationBar value={currentA} max={spec.breakerAmperes} label={`/${spec.breakerAmperes}A`} />
          </div>
        ) : (
          <span className="text-slate-400 font-sec-mono text-xs">—</span>
        )}
      </td>

      <td className="px-4 py-3 text-center">
        <Tooltip content={`RIC 04: Sección mínima de cobre para circuitos tipo [${row.type}].`}>
          <span className="text-amber-800 font-sec-mono text-xs bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md cursor-help font-bold">
            <Lock size={10} className="inline mr-1 text-amber-600/50" /> {spec.sectionMm2} mm²
          </span>
        </Tooltip>
      </td>

      <td className="px-4 py-3 text-center">
        <Tooltip content={`RIC 04: Capacidad nominal de disyuntor recomendada para circuitos de [${row.type}].`}>
          <span className="text-slate-700 font-sec-mono text-xs bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md cursor-help font-bold">
            <Lock size={10} className="inline mr-1 text-slate-400" /> {spec.breakerLabel}
          </span>
        </Tooltip>
      </td>

      <td className="px-4 py-3 text-right">
        {voltageDrop ? (
          <div className="flex flex-col items-end gap-1.5">
            <span className={cn("font-sec-mono text-xs tabular-nums font-bold", voltageDrop.exceeds ? "text-red-500" : "text-slate-700")}>
              {fmt(voltageDrop.dropPct)}%
            </span>
            <UtilizationBar value={voltageDrop.dropPct} max={voltageDrop.maxAllowedPct} label={`LÍM ${voltageDrop.maxAllowedPct}%`} />
          </div>
        ) : (
          <span className="text-slate-400 font-sec-mono text-xs">—</span>
        )}
      </td>

      {/* ── Fases (Corrección 4: Soporte trifásico 380V) ────────────────────── */}
      <td className="px-2 py-3 w-20">
        <select
          value={row.phases || 1}
          onChange={(e) => onUpdate(row.id, "phases" as keyof CircuitRow, e.target.value)}
          className="bg-white border border-slate-200 text-slate-800 text-[10px] font-sec-mono rounded-lg px-2 py-1.5 w-full outline-none uppercase"
        >
          <option value="1">1F 220V</option>
          <option value="3">3F 380V</option>
        </select>
      </td>

      {/* ── Ducto (Corrección 1: RIC N°04 Art. 8 — Canalización real) ──── */}
      <td className="px-2 py-3 w-24">
        <Tooltip content="RIC N°04 Art. 8 — Seleccione la canalización real del circuito para validar ocupación de ductos.">
          <select
            value={row.ductoId || "pvc_20"}
            onChange={(e) => onUpdate(row.id, "ductoId" as keyof CircuitRow, e.target.value)}
            className="bg-white border border-slate-200 text-slate-800 text-[10px] font-sec-mono rounded-lg px-2 py-1.5 w-full outline-none cursor-help"
          >
            {DUCTO_OPTIONS.map(d => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
        </Tooltip>
      </td>

      {/* ── Conductores Agrupados (RIC N°04 Art. 8 — Factor agrupamiento) ── */}
      <td className="px-2 py-3 w-16">
        <Tooltip content="RIC N°04 Art. 8 — Factor corrección agrupamiento. Número de conductores activos en el ducto.">
          <input
            type="number"
            min="2"
            max="20"
            value={row.numConductoresAgrupados || 3}
            onChange={(e) => onUpdate(row.id, "numConductoresAgrupados" as keyof CircuitRow, e.target.value)}
            className="w-full bg-slate-50 text-center font-sec-mono text-xs py-1.5 px-1 rounded-lg border border-slate-200 text-slate-800 outline-none focus:border-slate-900 cursor-help"
          />
        </Tooltip>
      </td>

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
