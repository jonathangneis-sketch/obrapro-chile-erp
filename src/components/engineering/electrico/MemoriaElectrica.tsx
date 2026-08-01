"use client";

/**
 * MemoriaElectrica — Herramienta real de cálculo eléctrico (RIC SEC).
 *
 * Consume el hook `useElectricalState`, que persiste el estado por proyecto
 * (useEstadoHerramienta) y corre el motor real `ElectricalEngine.auditTablero`
 * (electric.ts, testeado). No hay constantes normativas aquí: toda la
 * normativa (secciones mínimas, regla de oro Id≤In≤Iz, caída de tensión
 * 3%/5%, factores de demanda RIC N°03) vive en el motor.
 *
 * Antes la ruta /ingenieria/electrico era una maqueta estática con inputs sin
 * estado y una tabla de cargas hardcodeada. Este componente la reemplaza.
 */

import React from "react";
import { motion } from "framer-motion";
import {
  Zap,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Gauge,
} from "lucide-react";
import {
  useElectricalState,
  CircuitType,
  ComplianceStatus,
  type CircuitCalculated,
} from "@/hooks/useElectricalState";

const STATUS_COLOR: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "#10b981",
  [ComplianceStatus.WARNING]: "#f59e0b",
  [ComplianceStatus.CRITICAL]: "#ef4444",
  [ComplianceStatus.INCOMPLETE]: "#64748b",
};

const STATUS_LABEL: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "Conforme",
  [ComplianceStatus.WARNING]: "Revisar",
  [ComplianceStatus.CRITICAL]: "No cumple",
  [ComplianceStatus.INCOMPLETE]: "Incompleto",
};

const fmt = (n: number, d = 0) =>
  Number.isFinite(n)
    ? n.toLocaleString("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d })
    : "—";

function KpiCard({
  label,
  value,
  unit,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  icon: React.ElementType;
  accent: string;
}) {
  return (
    <div
      className="rounded-2xl border p-5 flex flex-col gap-2"
      style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
    >
      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center border"
          style={{ background: `${accent}1a`, color: accent, borderColor: `${accent}33` }}
        >
          <Icon size={16} />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--text-muted)" }}>
          {label}
        </span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-black" style={{ color: "var(--text-primary)" }}>
          {value}
        </span>
        {unit && (
          <span className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

const CELL: React.CSSProperties = {
  padding: "8px 10px",
  fontSize: "13px",
  color: "var(--text-primary)",
};
const TH: React.CSSProperties = {
  padding: "10px",
  fontSize: "10px",
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  color: "var(--text-muted)",
  fontWeight: 700,
  whiteSpace: "nowrap",
  textAlign: "left",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--bg-base)",
  border: "1px solid var(--border-subtle)",
  borderRadius: "8px",
  padding: "6px 8px",
  fontSize: "13px",
  color: "var(--text-primary)",
  outline: "none",
};

export default function MemoriaElectrica({ projectId }: { projectId?: string }) {
  const {
    rows,
    calculatedCircuits,
    summary,
    rawAudit,
    handleAddRow,
    handleUpdateRow,
    handleRemoveRow,
  } = useElectricalState(projectId);

  const calcById = React.useMemo(() => {
    const m = new Map<string, CircuitCalculated>();
    for (const c of calculatedCircuits) m.set(c.id, c);
    return m;
  }, [calculatedCircuits]);

  const overall = summary.overallStatus;

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center border"
              style={{ background: "#f59e0b1a", color: "#f59e0b", borderColor: "#f59e0b33" }}
            >
              <Zap size={16} />
            </div>
            <span className="text-[11px] font-black uppercase tracking-[0.2em]" style={{ color: "var(--text-muted)" }}>
              Ingeniería / Eléctrica
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight font-sora" style={{ color: "var(--text-primary)" }}>
            Cuadro de Cargas y Empalme
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Cálculo de conductores, protecciones y caída de tensión según Pliegos
            RIC SEC N°01 al N°19. Motor normativo verificado.
          </p>
        </div>
        <div
          className="rounded-2xl border px-5 py-3 flex items-center gap-3"
          style={{ background: "var(--bg-surface)", borderColor: `${STATUS_COLOR[overall]}44` }}
        >
          {overall === ComplianceStatus.OK ? (
            <CheckCircle2 size={22} style={{ color: STATUS_COLOR[overall] }} />
          ) : (
            <ShieldAlert size={22} style={{ color: STATUS_COLOR[overall] }} />
          )}
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider" style={{ color: "var(--text-muted)" }}>
              Sistema {summary.systemType} · {summary.systemVoltage}V
            </div>
            <div className="text-sm font-bold" style={{ color: STATUS_COLOR[overall] }}>
              {STATUS_LABEL[overall]}
              {summary.activeAlerts > 0 && ` · ${summary.activeAlerts} alerta(s)`}
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Potencia Instalada" value={fmt(summary.totalInstalledW)} unit="W" icon={Zap} accent="#3b82f6" />
        <KpiCard label="Demanda Máxima" value={fmt(summary.maxDemandW)} unit="W" icon={Gauge} accent="#a855f7" />
        <KpiCard label="Corriente Total" value={fmt(summary.totalCurrentA, 1)} unit="A" icon={Zap} accent="#f59e0b" />
        <KpiCard
          label="Circuitos Conformes"
          value={`${rawAudit.complianceSummary.compliantCircuits}/${rawAudit.complianceSummary.totalCircuits}`}
          icon={CheckCircle2}
          accent="#10b981"
        />
      </div>

      {/* Editor de circuitos */}
      <section
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div
          className="flex items-center justify-between px-5 py-3 border-b"
          style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}
        >
          <h2 className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
            Circuitos del Tablero
          </h2>
          <button
            onClick={handleAddRow}
            className="flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-1.5 transition-colors"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <Plus size={14} /> Agregar circuito
          </button>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <th style={TH}>Tipo de circuito</th>
                <th style={{ ...TH, textAlign: "center" }}>Cantidad</th>
                <th style={{ ...TH, textAlign: "center" }}>Potencia (W)</th>
                <th style={{ ...TH, textAlign: "center" }}>Largo (cm)</th>
                <th style={{ ...TH, textAlign: "center" }}>Fases</th>
                <th style={{ ...TH, textAlign: "center" }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ ...CELL, textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                    Sin circuitos. Agrega el primero para calcular el cuadro de cargas.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <td style={CELL}>
                    <select
                      value={r.type}
                      onChange={(e) => handleUpdateRow(r.id, "type", e.target.value)}
                      style={inputStyle}
                    >
                      {Object.values(CircuitType).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td style={{ ...CELL, width: 90 }}>
                    <input
                      type="number"
                      value={r.quantity}
                      onChange={(e) => handleUpdateRow(r.id, "quantity", e.target.value)}
                      style={{ ...inputStyle, textAlign: "center" }}
                      placeholder="1"
                    />
                  </td>
                  <td style={{ ...CELL, width: 110 }}>
                    <input
                      type="number"
                      value={r.powerW}
                      onChange={(e) => handleUpdateRow(r.id, "powerW", e.target.value)}
                      style={{ ...inputStyle, textAlign: "center" }}
                      placeholder="1200"
                    />
                  </td>
                  <td style={{ ...CELL, width: 110 }}>
                    <input
                      type="number"
                      value={r.lengthCm}
                      onChange={(e) => handleUpdateRow(r.id, "lengthCm", e.target.value)}
                      style={{ ...inputStyle, textAlign: "center" }}
                      placeholder="1500"
                    />
                  </td>
                  <td style={{ ...CELL, width: 90 }}>
                    <select
                      value={r.phases}
                      onChange={(e) => handleUpdateRow(r.id, "phases", e.target.value)}
                      style={inputStyle}
                    >
                      <option value={1}>1~ (220V)</option>
                      <option value={3}>3~ (380V)</option>
                    </select>
                  </td>
                  <td style={{ ...CELL, width: 44, textAlign: "center" }}>
                    <button
                      onClick={() => handleRemoveRow(r.id)}
                      aria-label="Eliminar circuito"
                      style={{ color: "#ef4444", background: "none", border: "none", cursor: "pointer" }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Resultados calculados por el motor */}
      <section
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div
          className="px-5 py-3 border-b font-bold text-sm"
          style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)", color: "var(--text-primary)" }}
        >
          Resultado del Cálculo (RIC N°04 — Regla de Oro Id ≤ In ≤ Iz)
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <th style={TH}>Circuito</th>
                <th style={{ ...TH, textAlign: "right" }}>Pot. total (W)</th>
                <th style={{ ...TH, textAlign: "right" }}>Corriente (A)</th>
                <th style={{ ...TH, textAlign: "right" }}>Sección (mm²)</th>
                <th style={{ ...TH, textAlign: "center" }}>Disyuntor</th>
                <th style={{ ...TH, textAlign: "right" }}>ΔV (%)</th>
                <th style={{ ...TH, textAlign: "center" }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const c = calcById.get(r.id);
                if (!c) return null;
                const st = c.validation.status;
                const dv = c.voltageDrop?.dropPct ?? 0;
                const dvExceeds = c.voltageDrop?.exceeds ?? false;
                return (
                  <React.Fragment key={r.id}>
                    <tr style={{ borderBottom: c.validation.alerts.length ? "none" : "1px solid var(--border-subtle)" }}>
                      <td style={{ ...CELL, fontWeight: 600 }}>{c.type}</td>
                      <td style={{ ...CELL, textAlign: "right" }}>{fmt(c.totalPowerW)}</td>
                      <td style={{ ...CELL, textAlign: "right" }}>{fmt(c.currentA, 1)}</td>
                      <td style={{ ...CELL, textAlign: "right", fontWeight: 700 }}>{fmt(c.spec.sectionMm2, 1)}</td>
                      <td style={{ ...CELL, textAlign: "center" }}>{c.spec.breakerLabel}</td>
                      <td style={{ ...CELL, textAlign: "right", color: dvExceeds ? "#ef4444" : "var(--text-secondary)", fontWeight: dvExceeds ? 700 : 400 }}>
                        {fmt(dv, 2)}
                      </td>
                      <td style={{ ...CELL, textAlign: "center" }}>
                        <span
                          className="inline-block text-[10px] font-bold px-2 py-1 rounded-md"
                          style={{ background: `${STATUS_COLOR[st]}1a`, color: STATUS_COLOR[st] }}
                        >
                          {STATUS_LABEL[st]}
                        </span>
                      </td>
                    </tr>
                    {c.validation.alerts.length > 0 && (
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td colSpan={7} style={{ padding: "0 10px 10px 10px" }}>
                          {c.validation.alerts.map((a, i) => (
                            <div key={i} className="flex items-start gap-1.5 text-[12px]" style={{ color: STATUS_COLOR[st] }}>
                              <AlertTriangle size={12} style={{ marginTop: 2, flexShrink: 0 }} />
                              <span>{a}</span>
                            </div>
                          ))}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Resumen de cumplimiento normativo */}
      {rawAudit.complianceSummary.infractions.length > 0 && (
        <section
          className="rounded-2xl border p-5"
          style={{ background: "var(--bg-surface)", borderColor: "#ef444444" }}
        >
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert size={18} style={{ color: "#ef4444" }} />
            <h2 className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              Infracciones normativas detectadas ({rawAudit.complianceSummary.infractions.length})
            </h2>
          </div>
          <ul className="space-y-2">
            {rawAudit.complianceSummary.infractions.map((inf, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px]" style={{ color: "var(--text-secondary)" }}>
                <span className="font-bold" style={{ color: "var(--text-primary)" }}>{inf.circuitName}:</span>
                <span>{inf.infraction}</span>
                <span className="ml-auto font-mono text-[11px] px-2 py-0.5 rounded" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                  {inf.ref}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-[11px] text-center" style={{ color: "var(--text-muted)" }}>
        Cálculo automático según Pliegos RIC SEC vigentes. Los cambios se guardan
        en el proyecto a medida que editas.
      </p>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
    </div>
  );
}
