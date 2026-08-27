"use client";

import React from "react";
import { LogIn, KeyRound, AlertTriangle, ChevronDown } from "lucide-react";

interface ActividadItem {
  id: number;
  action: string;
  detail: string;
  date: string;
  icon: string;
  color: string;
}

export function ProfileActivityFeed({ actividades }: { actividades: ActividadItem[] }) {
  const getIcon = (iconName: string, color: string) => {
    switch (iconName) {
      case "Clock": return <LogIn size={16} color={color} style={{ marginTop: "2px" }} />;
      case "ShieldCheck": return <KeyRound size={16} color={color} style={{ marginTop: "2px" }} />;
      case "ShieldAlert": return <AlertTriangle size={16} color={color} style={{ marginTop: "2px" }} />;
      default: return <LogIn size={16} color={color} style={{ marginTop: "2px" }} />;
    }
  };

  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "16px",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        border: "1px solid rgba(0,0,0,0.05)",
        boxShadow: "0 4px 12px rgba(0,0,0,0.02)",
        height: "100%",
      }}
    >
      <div
        style={{
          background: "#718096", // Gray
          padding: "16px 20px",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          color: "#ffffff",
        }}
      >
        <div style={{ background: "rgba(255,255,255,0.2)", padding: "6px", borderRadius: "8px" }}>
          <LogIn size={20} />
        </div>
        <h2 style={{ fontSize: "18px", fontWeight: 700, margin: 0, letterSpacing: "-0.01em" }}>
          Actividad
        </h2>
      </div>

      <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", flexGrow: 1, background: "rgba(113, 128, 150, 0.04)" }}>
        {actividades.length === 0 ? (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "32px 0", color: "var(--text-muted)", fontSize: "13px" }}>
            No hay actividad reciente.
          </div>
        ) : (
          actividades.map((item, idx) => (
            <div key={item.id} style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "12px 0", borderBottom: idx !== actividades.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}>
              {getIcon(item.icon, item.color === "blue" ? "#3b82f6" : item.color === "green" ? "#22c55e" : "#f59e0b")}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)" }}>{item.action}</span>
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{item.date} {item.detail ? `- ${item.detail}` : ""}</span>
              </div>
            </div>
          ))
        )}

        <div style={{ marginTop: "auto", paddingTop: "12px", display: "flex", justifyContent: "flex-end" }}>
          <button style={{ background: "none", border: "none", color: "#3b82f6", fontSize: "13px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
            Ver Más <ChevronDown size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
