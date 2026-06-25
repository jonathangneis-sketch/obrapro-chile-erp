"use client";

import React from "react";
import Link from "next/link";
import {
  TrendingUp, Activity, ArrowUpCircle, ArrowDownCircle, FileText, BarChart2, Wallet, Calculator, Receipt,
  ArrowRight, CheckCircle,
} from "lucide-react";

const MODULES = [
  {
    href: "/dashboard/finanzas/flujo-caja", icon: Activity, color: "#10B981", bg: "rgba(16,185,129,0.08)",
    title: "Flujo de Caja", desc: "Proyección de ingresos y egresos a 30, 60 y 90 días con alertas de liquidez.", kpi: "Gestión de liquidez",
  },
  {
    href: "/dashboard/finanzas/cxc", icon: ArrowUpCircle, color: "#2D6BE4", bg: "rgba(45,107,228,0.08)",
    title: "Cuentas por Cobrar", desc: "Control de Estados de Pago emitidos, facturas y cobranzas pendientes.", kpi: "Estados de Pago",
  },
  {
    href: "/dashboard/finanzas/cxp", icon: ArrowDownCircle, color: "#EF4444", bg: "rgba(239,68,68,0.08)",
    title: "Cuentas por Pagar", desc: "Gestión de facturas de proveedores, subcontratos y vencimientos.", kpi: "Control de pagos",
  },
  {
    href: "/dashboard/finanzas/facturacion", icon: FileText, color: "#F59E0B", bg: "rgba(245,158,11,0.08)",
    title: "Facturación", desc: "Emisión y recepción de facturas electrónicas (SII DTE). Integración con libro de ventas.", kpi: "DTE SII",
  },
  {
    href: "/dashboard/finanzas/presupuestos", icon: BarChart2, color: "#8B5CF6", bg: "rgba(139,92,246,0.08)",
    title: "Presupuesto Financiero", desc: "Control presupuestario de obra: real vs. planificado por partida y período.", kpi: "Control de costos",
  },
  {
    href: "/dashboard/finanzas/tesoreria", icon: Wallet, color: "#14B8A6", bg: "rgba(20,184,166,0.08)",
    title: "Tesorería", desc: "Conciliación bancaria, movimientos de caja chica y transferencias.", kpi: "Conciliación bancaria",
  },
  {
    href: "/dashboard/finanzas/tributario", icon: Calculator, color: "#6366F1", bg: "rgba(99,102,241,0.08)",
    title: "Módulo Tributario", desc: "Formulario F29 (IVA mensual) y F22 (renta anual). PPM y crédito SENCE.", kpi: "SII / F29 / F22",
  },

];

const STATS = [
  { label: "CxC por cobrar", value: "—", icon: ArrowUpCircle, color: "#10B981" },
  { label: "CxP por pagar", value: "—", icon: ArrowDownCircle, color: "#EF4444" },
  { label: "Flujo 30 días", value: "—", icon: Activity, color: "#3B82F6" },
  { label: "IVA mes actual", value: "—", icon: Receipt, color: "#F59E0B" },

];

export default function FinanzasPage() {
  return (
    <div style={{ padding: "28px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "10px",
            background: "linear-gradient(135deg, #10B981, #047857)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <TrendingUp size={18} color="#fff" />
          </div>
          <h1 style={{
            fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800,
            color: "var(--text-primary)", margin: 0, letterSpacing: "-0.03em",
          }}>
            Finanzas
          </h1>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "0 0 0 48px", lineHeight: 1.5 }}>
          Control financiero integral: CxC, CxP, flujo de caja, tesorería y cumplimiento tributario (SII).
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
          Finanzas se integra con el módulo de Proyectos (Estados de Pago) y RRHH (liquidaciones) para una visión financiera consolidada de la empresa.
        </p>
      </div>
    </div>
  );
}
