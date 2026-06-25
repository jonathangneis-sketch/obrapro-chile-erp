"use client";

import React from "react";
import Link from "next/link";
import {
  Scale, FolderOpen, ClipboardCheck, CheckCircle, Eye, BookOpen, Search, AlertTriangle, Clock,
  ArrowRight,
} from "lucide-react";

const MODULES = [
  {
    href: "/dashboard/legal/expediente", icon: FolderOpen, color: "#0EA5E9", bg: "rgba(14,165,233,0.08)",
    title: "Expediente Legal", desc: "Archivo digital de planos, resoluciones, certificados y documentos municipales.", kpi: "Trazabilidad legal",
  },
  {
    href: "/dashboard/legal/permisos-dom", icon: ClipboardCheck, color: "#10B981", bg: "rgba(16,185,129,0.08)",
    title: "Permisos DOM", desc: "Gestión de permisos de edificación: ingreso, tramitación y vencimientos.", kpi: "LGUC Art. 116+",
  },
  {
    href: "/dashboard/legal/recepciones", icon: CheckCircle, color: "#8B5CF6", bg: "rgba(139,92,246,0.08)",
    title: "Recepciones de Obra", desc: "Recepciones parciales y definitivas (DOM). Certificado de obra nueva.", kpi: "DOM / SERVIU",
  },
  {
    href: "/dashboard/legal/ito", icon: Eye, color: "#F59E0B", bg: "rgba(245,158,11,0.08)",
    title: "ITO", desc: "Gestión del Inspector Técnico de Obra: visitas, observaciones y cierre de punch list.", kpi: "LGUC Art. 144",
  },
  {
    href: "/dashboard/legal/normativas", icon: BookOpen, color: "#6366F1", bg: "rgba(99,102,241,0.08)",
    title: "Normativas Aplicables", desc: "Biblioteca de normas aplicables al proyecto: NCh, OGUC, RIC, RIDAA según especialidad.", kpi: "NCh · OGUC · RIC",
  },
  {
    href: "/dashboard/legal/auditorias", icon: Search, color: "#EF4444", bg: "rgba(239,68,68,0.08)",
    title: "Auditorías", desc: "Registro de auditorías de calidad, seguridad y medioambiente con plan de acción.", kpi: "ISO 9001 / 45001",
  },

];

const STATS = [
  { label: "Permisos vigentes", value: "—", icon: ClipboardCheck, color: "#0EA5E9" },
  { label: "Recepciones pendientes", value: "—", icon: CheckCircle, color: "#10B981" },
  { label: "Auditorías abiertas", value: "—", icon: AlertTriangle, color: "#F59E0B" },
  { label: "Vence en 30 días", value: "—", icon: Clock, color: "#EF4444" },

];

export default function LegalPage() {
  return (
    <div style={{ padding: "28px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "10px",
            background: "linear-gradient(135deg, #0EA5E9, #0369A1)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Scale size={18} color="#fff" />
          </div>
          <h1 style={{
            fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800,
            color: "var(--text-primary)", margin: 0, letterSpacing: "-0.03em",
          }}>
            Legal y Permisos DOM
          </h1>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "0 0 0 48px", lineHeight: 1.5 }}>
          Expediente municipal, permisos de edificación, recepciones y auditorías de cumplimiento normativo.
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
          El módulo Legal se sincroniza con Control de Obra (ITO, NCR) y Biblioteca (normativas) para trazabilidad completa del expediente municipal.
        </p>
      </div>
    </div>
  );
}
