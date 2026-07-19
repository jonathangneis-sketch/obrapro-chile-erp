"use client";

// Centro de Operaciones — card "Estado por Módulo" (datos reales)

import React from "react";

export interface ModuleProgressProps {
  ingenieria: number; // 0-100
  economia: number;
  programacion: number;
  construccion: number;
  normativa: number;
}

export function ModuleProgress({
  ingenieria,
  economia,
  programacion,
  construccion,
  normativa,
}: ModuleProgressProps) {
  const MODULES = [
    {
      icon: "📐",
      name: "Diseño e Ingeniería",
      pct: Math.round(ingenieria),
      color:
        ingenieria >= 80 ? "#16A34A" : ingenieria > 0 ? "#2D6BE4" : "#9CA3AF",
    },
    {
      icon: "💰",
      name: "Economía",
      pct: Math.round(economia),
      color: economia >= 80 ? "#16A34A" : economia > 0 ? "#2D6BE4" : "#9CA3AF",
    },
    {
      icon: "📅",
      name: "Programación",
      pct: Math.round(programacion),
      color:
        programacion >= 80
          ? "#16A34A"
          : programacion > 0
            ? "#D97706"
            : "#9CA3AF",
    },
    {
      icon: "🏗️",
      name: "Construcción",
      pct: Math.round(construccion),
      color:
        construccion >= 80
          ? "#16A34A"
          : construccion > 0
            ? "#DC2626"
            : "#9CA3AF",
    },
    {
      icon: "🏛",
      name: "Permisos y Normativa",
      pct: Math.round(normativa),
      color:
        normativa >= 80 ? "#16A34A" : normativa > 0 ? "#D97706" : "#9CA3AF",
    },
  ];

  const general = Math.round(
    MODULES.reduce((s, m) => s + m.pct, 0) / MODULES.length,
  );

  return (
    <div className="flex flex-col gap-3">
      {MODULES.map((mod) => (
        <div key={mod.name}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px]">{mod.icon}</span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: "#374151" }}
              >
                {mod.name}
              </span>
            </div>
            <span
              className="text-[11px] font-bold tabular-nums"
              style={{
                color: mod.color,
                fontFamily: "var(--font-jetbrains, monospace)",
              }}
            >
              {mod.pct}%
            </span>
          </div>
          <div
            className="h-1.5 rounded-full overflow-hidden"
            style={{ background: "#F1F5F9" }}
          >
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${mod.pct}%`, background: mod.color }}
            />
          </div>
        </div>
      ))}

      <div className="border-t my-1" style={{ borderColor: "#E2E8F0" }} />

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold" style={{ color: "#1E3A5F" }}>
            Progreso General
          </span>
          <span
            className="text-[13px] font-bold tabular-nums"
            style={{
              color: "#2D6BE4",
              fontFamily: "var(--font-jetbrains, monospace)",
            }}
          >
            {general}%
          </span>
        </div>
        <div
          className="h-2.5 rounded-full overflow-hidden"
          style={{ background: "#EEF4FF" }}
        >
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${general}%`, background: "#2D6BE4" }}
          />
        </div>
      </div>
    </div>
  );
}
