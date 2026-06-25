// Centro de Operaciones — barra inferior de KPIs fija (datos reales)

import React from "react";

const mono: React.CSSProperties = {
  fontFamily: "var(--font-jetbrains, 'JetBrains Mono', monospace)",
};

function fmtCLP(n: number): string {
  return "$ " + Math.round(n).toLocaleString("es-CL");
}

export interface KpiFooterProps {
  presupuestoTotal: number;
  costoEjecutado: number;
  avanceFisico: number;        // 0-100
  diasRestantes: number | null;
  fechaTermino: string;
  personalEnObra: number;
  clima: string;
  temperatura: number | null;
  atrasado: boolean;
}

export function KpiFooter({
  presupuestoTotal,
  costoEjecutado,
  avanceFisico,
  diasRestantes,
  fechaTermino,
  personalEnObra,
  clima,
  temperatura,
  atrasado,
}: KpiFooterProps) {
  const pctUsado = presupuestoTotal > 0
    ? Math.round((costoEjecutado / presupuestoTotal) * 100)
    : 0;

  const KPIS = [
    {
      value: presupuestoTotal > 0 ? fmtCLP(presupuestoTotal) : "—",
      label: "Presupuesto Total",
      sub:   presupuestoTotal > 0 ? `${pctUsado}% ejecutado` : "Sin presupuesto",
      alert: false,
    },
    {
      value: costoEjecutado > 0 ? fmtCLP(costoEjecutado) : "—",
      label: "Costo Ejecutado",
      sub:   presupuestoTotal > 0 ? `${pctUsado}% del presupuesto` : "—",
      alert: pctUsado > 90,
    },
    {
      value: `${Math.round(avanceFisico)}%`,
      label: "Avance Físico",
      sub:   atrasado ? "Con atraso" : avanceFisico === 0 ? "Sin iniciar" : "En tiempo",
      alert: atrasado,
    },
    {
      value: diasRestantes !== null ? String(Math.abs(diasRestantes)) : "—",
      unit:  diasRestantes !== null ? (diasRestantes < 0 ? "días vencido" : "días") : undefined,
      label: "Días Restantes",
      sub:   fechaTermino !== "—" ? fechaTermino : "Sin fecha de término",
      alert: diasRestantes !== null && diasRestantes < 0,
    },
    {
      value: String(personalEnObra),
      unit:  "trab.",
      label: "Mano de Obra",
      sub:   personalEnObra > 0 ? "Último registro" : "Sin registros",
      alert: false,
    },
    {
      value: temperatura !== null ? `${temperatura}°C` : "—",
      label: "Clima",
      sub:   clima || "Sin datos",
      alert: false,
    },
  ];

  return (
    <div
      className="flex-shrink-0 flex items-stretch"
      style={{ background: "rgba(255,255,255,0.97)", borderTop: "1px solid #E2E8F0", height: "64px" }}
    >
      {KPIS.map((kpi) => (
        <div
          key={kpi.label}
          className="flex-1 flex flex-col justify-center px-4"
          style={{ borderRight: "1px solid #E2E8F0" }}
        >
          <div className="flex items-baseline gap-1">
            <span
              className="text-[15px] font-bold leading-none tabular-nums"
              style={{ color: kpi.alert ? "#DC2626" : "#1E3A5F", ...mono }}
            >
              {kpi.value}
            </span>
            {"unit" in kpi && kpi.unit && (
              <span className="text-[10px] font-semibold" style={{ color: "#64748B" }}>
                {kpi.unit}
              </span>
            )}
          </div>
          <p className="text-[10px] font-semibold mt-0.5 truncate" style={{ color: "#64748B" }}>
            {kpi.label}
          </p>
          <p className="text-[9px] mt-0.5 truncate" style={{ color: kpi.alert ? "#DC2626" : "#94A3B8" }}>
            {kpi.sub}
          </p>
        </div>
      ))}
    </div>
  );
}
