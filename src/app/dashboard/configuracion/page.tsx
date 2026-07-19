"use client";

import React from "react";
import Link from "next/link";
import {
  Settings,
  Users,
  ShieldCheck,
  UserPlus,
  List,
  Sliders,
  Plug,
  ArrowRight,
  CheckCircle,
} from "lucide-react";

const MODULES = [
  {
    href: "/dashboard/configuracion/usuarios",
    icon: Users,
    color: "#6366F1",
    bg: "rgba(99,102,241,0.08)",
    title: "Usuarios",
    desc: "Gestión de cuentas de usuario: invitaciones, contraseñas y acceso multi-proyecto.",
    kpi: "Multi-tenant",
  },
  {
    href: "/dashboard/configuracion/roles-rbac",
    icon: ShieldCheck,
    color: "#10B981",
    bg: "rgba(16,185,129,0.08)",
    title: "Roles y Permisos",
    desc: "Control de acceso por rol (RBAC): SUPER_ADMIN, GERENTE, PRESUPUESTADOR, ITO, etc.",
    kpi: "11 roles ObraPro",
  },
  {
    href: "/dashboard/configuracion/equipo",
    icon: UserPlus,
    color: "#3B82F6",
    bg: "rgba(59,130,246,0.08)",
    title: "Equipo",
    desc: "Estructura organizacional: cargos, departamentos y asignaciones a proyectos.",
    kpi: "Organigrama",
  },
  {
    href: "/dashboard/configuracion/catalogos",
    icon: List,
    color: "#F59E0B",
    bg: "rgba(245,158,11,0.08)",
    title: "Catálogos",
    desc: "Listas maestras: AFP, Isapres, Mutuales, unidades de medida, cargos y especialidades.",
    kpi: "Datos maestros",
  },
  {
    href: "/dashboard/configuracion/parametros",
    icon: Sliders,
    color: "#8B5CF6",
    bg: "rgba(139,92,246,0.08)",
    title: "Parámetros del Sistema",
    desc: "Configuración global: UTM vigente, monedas, umbrales de alerta y reglas de negocio.",
    kpi: "UTM 2026: $65.984",
  },
  {
    href: "/dashboard/configuracion/integraciones",
    icon: Plug,
    color: "#14B8A6",
    bg: "rgba(20,184,166,0.08)",
    title: "Integraciones",
    desc: "Conexión con SII (DTE), Previred, SENCE y APIs externas (clima, geolocalización).",
    kpi: "API SII · Previred",
  },
];

const STATS = [
  { label: "Usuarios activos", value: "—", icon: Users, color: "#6366F1" },
  { label: "Roles definidos", value: "—", icon: ShieldCheck, color: "#10B981" },
  { label: "Integraciones", value: "—", icon: Plug, color: "#3B82F6" },
  { label: "Catálogos", value: "—", icon: List, color: "#F59E0B" },
];

export default function ConfiguracionPage() {
  return (
    <div
      style={{
        padding: "28px 32px",
        background: "transparent",
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "6px",
          }}
        >
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #64748B, #475569)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Settings size={18} color="#fff" />
          </div>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "22px",
              fontWeight: 800,
              color: "var(--text-primary)",
              margin: 0,
              letterSpacing: "-0.03em",
            }}
          >
            Configuración
          </h1>
        </div>
        <p
          style={{
            color: "var(--text-secondary)",
            fontSize: "13px",
            margin: "0 0 0 48px",
            lineHeight: 1.5,
          }}
        >
          Administración del sistema: empresa, usuarios, roles, catálogos e
          integraciones externas.
        </p>
      </div>

      {/* Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: "16px",
          marginBottom: "32px",
        }}
      >
        {STATS.map((s) => (
          <div
            key={s.label}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "12px",
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                flexShrink: 0,
                background: `${s.color}18`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <s.icon size={17} color={s.color} />
            </div>
            <div>
              <div
                style={{
                  fontSize: "22px",
                  fontWeight: 800,
                  color: "var(--text-primary)",
                  lineHeight: 1,
                }}
              >
                {s.value}
              </div>
              <div
                style={{
                  fontSize: "10.5px",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                  marginTop: "3px",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                {s.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
          gap: "20px",
        }}
      >
        {MODULES.map((m) => (
          <Link key={m.href} href={m.href} style={{ textDecoration: "none" }}>
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "14px",
                padding: "22px 24px",
                transition: "box-shadow 0.15s, border-color 0.15s",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow =
                  "0 4px 24px rgba(0,0,0,0.08)";
                (e.currentTarget as HTMLDivElement).style.borderColor =
                  m.color + "60";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
                (e.currentTarget as HTMLDivElement).style.borderColor =
                  "var(--border-subtle)";
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "11px",
                    flexShrink: 0,
                    background: m.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <m.icon size={20} color={m.color} />
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      marginBottom: "6px",
                    }}
                  >
                    {m.title}
                  </div>
                  <p
                    style={{
                      fontSize: "12px",
                      color: "var(--text-secondary)",
                      lineHeight: 1.5,
                      margin: "0 0 10px",
                    }}
                  >
                    {m.desc}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        color: m.color,
                        background: m.bg,
                        padding: "3px 8px",
                        borderRadius: "4px",
                        letterSpacing: "0.04em",
                      }}
                    >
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
      <div
        style={{
          marginTop: "36px",
          padding: "16px 20px",
          background: "rgba(45,107,228,0.05)",
          border: "1px solid rgba(45,107,228,0.15)",
          borderRadius: "10px",
          display: "flex",
          gap: "12px",
          alignItems: "flex-start",
        }}
      >
        <CheckCircle
          size={15}
          color="#2D6BE4"
          style={{ flexShrink: 0, marginTop: "1px" }}
        />
        <p
          style={{
            fontSize: "12px",
            color: "var(--text-secondary)",
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          Los parámetros configurados aquí afectan todos los módulos. El valor
          de UTM, los roles y los catálogos son la base del sistema.
        </p>
      </div>
    </div>
  );
}
