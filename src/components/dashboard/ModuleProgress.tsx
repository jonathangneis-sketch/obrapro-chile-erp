"use client";

// Centro de Operaciones — card "Estado por Módulo"

const MODULES = [
  { icon: "📐", name: "Diseño e Ingeniería", pct: 100, color: "#16A34A" },
  { icon: "💰", name: "Economía",             pct: 80,  color: "#2D6BE4" },
  { icon: "📅", name: "Programación",         pct: 60,  color: "#D97706" },
  { icon: "🏗️", name: "Construcción",         pct: 20,  color: "#DC2626" },
  { icon: "📄", name: "Documentación",        pct: 10,  color: "#9CA3AF" },
];

const GENERAL_PCT = 62;

export function ModuleProgress() {
  return (
    <div className="flex flex-col gap-3">
      {MODULES.map((mod) => (
        <div key={mod.name}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px]">{mod.icon}</span>
              <span className="text-[11px] font-semibold" style={{ color: "#374151" }}>
                {mod.name}
              </span>
            </div>
            <span
              className="text-[11px] font-bold tabular-nums"
              style={{ color: mod.color, fontFamily: "var(--font-jetbrains, monospace)" }}
            >
              {mod.pct}%
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#F1F5F9" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${mod.pct}%`, background: mod.color }}
            />
          </div>
        </div>
      ))}

      {/* Divider */}
      <div className="border-t my-1" style={{ borderColor: "#E2E8F0" }} />

      {/* Progreso General */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold" style={{ color: "#1E3A5F" }}>
            Progreso General
          </span>
          <span
            className="text-[13px] font-bold tabular-nums"
            style={{ color: "#2D6BE4", fontFamily: "var(--font-jetbrains, monospace)" }}
          >
            {GENERAL_PCT}%
          </span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "#EEF4FF" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${GENERAL_PCT}%`, background: "linear-gradient(90deg, #2D6BE4, #60A5FA)" }}
          />
        </div>
      </div>
    </div>
  );
}
