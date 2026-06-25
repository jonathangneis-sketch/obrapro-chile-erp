"use client";

import React from "react";
import Link from "next/link";
import {
  Users, FileText, DollarSign, ShieldCheck, Calendar, ScrollText, BookOpen, ClipboardCheck, UserCheck,
  ArrowRight, CheckCircle,
} from "lucide-react";

const MODULES = [
  {
    href: "/dashboard/rrhh/trabajadores", icon: Users, color: "#6366F1", bg: "rgba(99,102,241,0.08)",
    title: "Trabajadores", desc: "Ficha de personal: RUT, cargo, contrato, AFP, Isapre, Mutual y EPP.", kpi: "Padrón activo",
  },
  {
    href: "/dashboard/rrhh/contratos", icon: FileText, color: "#3B82F6", bg: "rgba(59,130,246,0.08)",
    title: "Contratos", desc: "Generación, firma y carga al portal de la Dirección del Trabajo (DT).", kpi: "Ley 20.123 + CT",
  },
  {
    href: "/dashboard/rrhh/liquidaciones", icon: DollarSign, color: "#10B981", bg: "rgba(16,185,129,0.08)",
    title: "Liquidaciones", desc: "Cálculo de sueldo líquido con descuentos AFP, salud, mutual y carga de familia.", kpi: "Conforme CT Art. 54",
  },
  {
    href: "/dashboard/rrhh/previred-mutual", icon: ShieldCheck, color: "#F59E0B", bg: "rgba(245,158,11,0.08)",
    title: "Previred y Mutual", desc: "Generación de archivo de pago de cotizaciones previsionales y accidentes del trabajo.", kpi: "Plazo 10° día hábil",
  },
  {
    href: "/dashboard/rrhh/vacaciones", icon: Calendar, color: "#8B5CF6", bg: "rgba(139,92,246,0.08)",
    title: "Vacaciones", desc: "Control de feriado legal (15 días hábiles) y vacaciones proporcionales.", kpi: "CT Art. 67",
  },
  {
    href: "/dashboard/rrhh/finiquitos", icon: ScrollText, color: "#EF4444", bg: "rgba(239,68,68,0.08)",
    title: "Finiquitos", desc: "Cálculo automático de indemnización según causal (159, 160, 161 CT) y feriado pendiente.", kpi: "Ratificación INSR",
  },
  {
    href: "/dashboard/rrhh/sence", icon: BookOpen, color: "#14B8A6", bg: "rgba(20,184,166,0.08)",
    title: "SENCE", desc: "Registro de capacitaciones con código SENCE y gestión de franquicia tributaria.", kpi: "Franquicia 1% remuneraciones",
  },
  {
    href: "/dashboard/rrhh/asistencia-global", icon: ClipboardCheck, color: "#64748B", bg: "rgba(100,116,139,0.08)",
    title: "Asistencia Global", desc: "Control de asistencia mensual por proyecto con códigos P/F/L/V/S.", kpi: "Registro Código del Trabajo",
  },
  {
    href: "/dashboard/rrhh/asistencia", icon: UserCheck, color: "#2D6BE4", bg: "rgba(45,107,228,0.08)",
    title: "Asistencia Cuadrilla", desc: "Control diario de terreno: entrada, salida y horas extras por faena.", kpi: "Integración parte diario",
  },

];

const STATS = [
  { label: "Trabajadores activos", value: "—", icon: UserCheck, color: "#6366F1" },
  { label: "Contratos vigentes", value: "—", icon: FileText, color: "#3B82F6" },
  { label: "Pendientes Previred", value: "—", icon: ShieldCheck, color: "#F59E0B" },
  { label: "Solicitudes vacaciones", value: "—", icon: Calendar, color: "#10B981" },

];

export default function RrhhPage() {
  return (
    <div style={{ padding: "28px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "10px",
            background: "linear-gradient(135deg, #6366F1, #4338CA)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Users size={18} color="#fff" />
          </div>
          <h1 style={{
            fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800,
            color: "var(--text-primary)", margin: 0, letterSpacing: "-0.03em",
          }}>
            Capital Humano
          </h1>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "0 0 0 48px", lineHeight: 1.5 }}>
          Gestión de personas, contratos y remuneraciones. Cumplimiento laboral chileno (Código del Trabajo, Previred, DT).
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "32px" }}>
        {STATS.map(s => (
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

      {/* Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "20px" }}>
        {MODULES.map(m => (
          <Link key={m.href} href={m.href} style={{ textDecoration: "none" }}>
            <div
              style={{
                background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
                borderRadius: "14px", padding: "22px 24px",
                transition: "box-shadow 0.15s, border-color 0.15s", cursor: "pointer",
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

      {/* Footer */}
      <div style={{
        marginTop: "36px", padding: "16px 20px",
        background: "rgba(45,107,228,0.05)", border: "1px solid rgba(45,107,228,0.15)",
        borderRadius: "10px", display: "flex", gap: "12px", alignItems: "flex-start",
      }}>
        <CheckCircle size={15} color="#2D6BE4" style={{ flexShrink: 0, marginTop: "1px" }} />
        <p style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
          Capital Humano integra la gestión de personas con el parte diario de obra — las horas registradas en terreno se consolidan automáticamente en las liquidaciones mensuales.
        </p>
      </div>
    </div>
  );
}
