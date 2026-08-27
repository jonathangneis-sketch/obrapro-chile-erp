"use client";

import React from "react";

interface FunnelStage {
  label: string;
  count: number;
  color: string;
}

const STAGES: FunnelStage[] = [
  { label: "Prospección", count: 335, color: "#9F7AEA" },
  { label: "Lead", count: 336, color: "#667EEA" },
  { label: "Contacto", count: 212, color: "#48BB78" },
  { label: "Negociación", count: 117, color: "#68D391" },
  { label: "Cierre", count: 12, color: "#F6AD55" },
  { label: "Cierre", count: 9, color: "#F6E05E" },
];

export function FunnelChart() {
  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "24px",
        padding: "32px",
        display: "flex",
        flexDirection: "column",
        border: "1px solid rgba(0,0,0,0.04)",
        boxShadow: "0 4px 24px rgba(0,0,0,0.02)",
      }}
    >
      <h3
        style={{
          fontSize: "18px",
          fontWeight: 800,
          color: "var(--text-primary)",
          letterSpacing: "-0.02em",
          margin: "0 0 24px 0",
        }}
      >
        Embudo de Ventas
      </h3>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "center", width: "100%" }}>
        {STAGES.map((stage, idx) => {
          // Calculate a diminishing width from 100% down to roughly 20%
          const baseWidth = 100;
          const decreasePerStep = 15;
          const currentWidth = Math.max(20, baseWidth - idx * decreasePerStep);

          return (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                width: "100%",
                gap: "16px",
              }}
            >
              <div
                style={{
                  width: "60%",
                  display: "flex",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: `${currentWidth}%`,
                    height: "36px",
                    background: stage.color,
                    clipPath: "polygon(5% 0, 95% 0, 100% 100%, 0% 100%)", // slight trapezoid
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "white",
                    fontWeight: 700,
                    fontSize: "13px",
                  }}
                >
                  {stage.count}
                </div>
              </div>
              <div
                style={{
                  width: "40%",
                  fontSize: "13px",
                  color: "var(--text-secondary)",
                  fontWeight: 600,
                }}
              >
                {stage.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
