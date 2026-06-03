// Centro de Operaciones — barra inferior de KPIs fija

const KPIS = [
  { value: "$ 68.450.000", unit: null,         label: "Presupuesto Total",  sub: "80% del presupuesto",  alert: false },
  { value: "$ 54.760.000", unit: null,         label: "Costo Ejecutado",    sub: "64% del presupuesto",  alert: false },
  { value: "20%",          unit: null,         label: "Avance Físico",      sub: "Atrasado 5 días",      alert: true  },
  { value: "143",          unit: "días",       label: "Días Restantes",     sub: "15 Oct 2025",          alert: false },
  { value: "8",            unit: "trabajadores", label: "Mano de Obra",     sub: "En obra",              alert: false },
  { value: "18°C",         unit: null,         label: "Clima Actual",       sub: "Despejado ☀️",          alert: false },
];

export function KpiFooter() {
  return (
    <div
      className="flex-shrink-0 flex items-stretch"
      style={{
        background: "rgba(255,255,255,0.97)",
        borderTop: "1px solid #E2E8F0",
        height: "64px",
      }}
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
              style={{
                color: kpi.alert ? "#DC2626" : "#1E3A5F",
                fontFamily: "var(--font-jetbrains, 'JetBrains Mono', monospace)",
              }}
            >
              {kpi.value}
            </span>
            {kpi.unit && (
              <span className="text-[10px] font-semibold" style={{ color: "#64748B" }}>
                {kpi.unit}
              </span>
            )}
          </div>
          <p
            className="text-[10px] font-semibold mt-0.5 truncate"
            style={{ color: "#64748B" }}
          >
            {kpi.label}
          </p>
          <p
            className="text-[9px] mt-0.5 truncate"
            style={{ color: kpi.alert ? "#DC2626" : "#94A3B8" }}
          >
            {kpi.sub}
          </p>
        </div>
      ))}
    </div>
  );
}
