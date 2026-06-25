"use client";

import React from "react";
import Link from "next/link";
import {
  ScrollText, FileText, AlertTriangle, GitMerge, LineChart,
  TrendingUp, CheckCircle, Clock, ArrowRight, HardHat, ClipboardList,
} from "lucide-react";

const MODULES = [
  {
    href: "/dashboard/control-obra/parte-diario",
    icon: ClipboardList,
    color: "#10B981",
    bg: "rgba(16,185,129,0.08)",
    title: "Parte Diario",
    desc: "Registro diario de dotación, equipos, avance de actividades, incidentes y condición climática.",
    kpi: "Trazabilidad completa de faena",
  },
  {
    href: "/dashboard/control-obra/libro-obras",
    icon: ScrollText,
    color: "#2D6BE4",
    bg: "rgba(45,107,228,0.08)",
    title: "Libro de Obras",
    desc: "Registro oficial de faenas, inspecciones ITO y comunicaciones de la obra.",
    kpi: "Herramienta legal obligatoria (LGUC Art. 144)",
  },
  {
    href: "/dashboard/control-obra/rdi",
    icon: FileText,
    color: "#3B82F6",
    bg: "rgba(59,130,246,0.08)",
    title: "RDI",
    desc: "Resolución de Diseño e Instrucciones — solicitudes formales de aclaración al proyectista.",
    kpi: "Trazabilidad total de cambios",
  },
  {
    href: "/dashboard/control-obra/ncr",
    icon: AlertTriangle,
    color: "#F59E0B",
    bg: "rgba(245,158,11,0.08)",
    title: "No Conformidades (NCR)",
    desc: "Registro y seguimiento de defectos de calidad con cierre de ciclo y reincidencias.",
    kpi: "Control de calidad ISO 9001",
  },
  {
    href: "/dashboard/control-obra/interferencias",
    icon: GitMerge,
    color: "#8B5CF6",
    bg: "rgba(139,92,246,0.08)",
    title: "Interferencias BIM",
    desc: "Detección y gestión de clashes entre especialidades exportados desde el modelo BIM.",
    kpi: "Reduce cambios de obra en un 40%",
  },
  {
    href: "/dashboard/control-obra/curva-avance",
    icon: LineChart,
    color: "#10B981",
    bg: "rgba(16,185,129,0.08)",
    title: "Curva de Avance",
    desc: "Valor Ganado (EV) vs. Planificado (PV) — visualización del desempeño de obra en el tiempo.",
    kpi: "Índice CPI y SPI en tiempo real",
  },
];

export default function ControlObraPage() {
  return (
    <div style={{ padding: "28px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "10px",
            background: "linear-gradient(135deg, #2D6BE4, #1A4FC4)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <HardHat size={18} color="#fff" />
          </div>
          <h1 style={{
            fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800,
            color: "var(--text-primary)", margin: 0, letterSpacing: "-0.03em",
          }}>
            Control de Obra
          </h1>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "0 0 0 48px", lineHeight: 1.5 }}>
          Centro de registro técnico-legal de la obra. Trazabilidad completa desde el Libro hasta la Curva de Avance.
        </p>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "32px" }}>
        {[
          { label: "RDI Abiertas", value: "—", icon: FileText, color: "#3B82F6" },
          { label: "NCR Pendientes", value: "—", icon: AlertTriangle, color: "#F59E0B" },
          { label: "Interferencias", value: "—", icon: GitMerge, color: "#8B5CF6" },
          { label: "Avance Global", value: "—", icon: TrendingUp, color: "#10B981" },
        ].map(s => (
          <div key={s.label} style={{
            background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
            borderRadius: "12px", padding: "16px 20px",
            display: "flex", alignItems: "center", gap: "14px",
          }}>
            <div style={{
              width: "38px", height: "38px", borderRadius: "10px", flexShrink: 0,
              background: `${s.color}18`, display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <s.icon size={17} color={s.color} />
            </div>
            <div>
              <div style={{ fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: "10.5px", color: "var(--text-muted)", fontWeight: 600, marginTop: "3px", textTransform: "uppercase", letterSpacing: "0.06em" }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Module cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "20px" }}>
        {MODULES.map(m => (
          <Link key={m.href} href={m.href} style={{ textDecoration: "none" }}>
            <div style={{
              background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
              borderRadius: "14px", padding: "22px 24px",
              transition: "box-shadow 0.15s, border-color 0.15s",
              cursor: "pointer",
            }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 24px rgba(0,0,0,0.08)";
                (e.currentTarget as HTMLDivElement).style.borderColor = m.color + "60";
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
                (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border-subtle)";
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
                <div style={{
                  width: "42px", height: "42px", borderRadius: "11px", flexShrink: 0,
                  background: m.bg, display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <m.icon size={20} color={m.color} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "6px" }}>
                    {m.title}
                  </div>
                  <p style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5, margin: "0 0 10px" }}>
                    {m.desc}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{
                      fontSize: "10px", fontWeight: 700, color: m.color,
                      background: m.bg, padding: "3px 8px", borderRadius: "4px", letterSpacing: "0.04em",
                    }}>
                      {m.kpi}
                    </span>
                    <ArrowRight size={13} color="var(--text-muted)" />
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Info footer */}
      <div style={{
        marginTop: "36px", padding: "16px 20px",
        background: "rgba(45,107,228,0.05)", border: "1px solid rgba(45,107,228,0.15)",
        borderRadius: "10px", display: "flex", gap: "12px", alignItems: "flex-start",
      }}>
        <CheckCircle size={15} color="#2D6BE4" style={{ flexShrink: 0, marginTop: "1px" }} />
        <p style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
          <strong style={{ color: "var(--text-primary)" }}>Control de Obra</strong> es el módulo dor de ObraPro. A diferencia de un ERP genérico, aquí se gestiona la trazabilidad técnica-legal de la obra activa — desde el Libro oficial hasta el valor ganado. Está pensado para el <strong style={{ color: "var(--text-primary)" }}>Jefe de Terreno, ITO y Gerente de Proyecto</strong>.
        </p>
      </div>
    </div>
  );
}
