"use client";

import React from "react";
import {
  ShieldCheck,
  Crown,
  Users,
  Eye,
  Briefcase,
  BarChart3,
  Package,
  HardHat,
  UserCheck,
} from "lucide-react";

type RolDef = {
  id: string;
  nombre: string;
  descripcion: string;
  icon: React.ElementType;
  color: string;
  modulos: string[];
};

const ROLES: RolDef[] = [
  {
    id: "SUPER_ADMIN",
    nombre: "Super Administrador",
    descripcion:
      "Acceso total a todos los módulos y configuraciones del sistema.",
    icon: Crown,
    color: "#FF6B2B",
    modulos: [
      "Empresa",
      "CRM",
      "Legal",
      "Proyectos",
      "RRHH",
      "Finanzas",
      "Abastecimiento",
      "Activos",
      "Configuración",
    ],
  },
  {
    id: "ADMIN",
    nombre: "Administrador",
    descripcion: "Gestión completa excepto configuración de roles y seguridad.",
    icon: ShieldCheck,
    color: "#2D6BE4",
    modulos: [
      "Empresa",
      "CRM",
      "Legal",
      "Proyectos",
      "RRHH",
      "Finanzas",
      "Abastecimiento",
      "Activos",
    ],
  },
  {
    id: "GERENTE_PROYECTO",
    nombre: "Gerente de Proyecto",
    descripcion: "Gestión de proyectos, CRM, finanzas y abastecimiento.",
    icon: Briefcase,
    color: "#7C3AED",
    modulos: ["CRM", "Proyectos", "Finanzas", "Abastecimiento"],
  },
  {
    id: "JEFE_TERRENO",
    nombre: "Jefe de Terreno",
    descripcion: "Operaciones en obra: proyectos y activos asignados.",
    icon: HardHat,
    color: "#D97706",
    modulos: ["Proyectos", "Activos"],
  },
  {
    id: "PRESUPUESTADOR",
    nombre: "Presupuestador",
    descripcion: "APU, itemizados y cubicaciones de proyectos.",
    icon: BarChart3,
    color: "#059669",
    modulos: ["Proyectos"],
  },
  {
    id: "RRHH",
    nombre: "Recursos Humanos",
    descripcion: "Gestión completa de personal, liquidaciones y asistencia.",
    icon: Users,
    color: "#0891B2",
    modulos: ["RRHH"],
  },
  {
    id: "CONTADOR",
    nombre: "Contador",
    descripcion: "Finanzas, facturas, F29 y costos.",
    icon: BarChart3,
    color: "#BE185D",
    modulos: ["Finanzas"],
  },
  {
    id: "BODEGUERO",
    nombre: "Bodeguero",
    descripcion: "Inventario, órdenes de compra y control de materiales.",
    icon: Package,
    color: "#92400E",
    modulos: ["Abastecimiento"],
  },
  {
    id: "ITO",
    nombre: "Inspector Técnico de Obra",
    descripcion: "Solo lectura en proyectos y documentación de obra.",
    icon: Eye,
    color: "#475569",
    modulos: ["Proyectos (solo lectura)", "Legal (solo lectura)"],
  },
  {
    id: "CLIENTE",
    nombre: "Cliente",
    descripcion: "Portal de seguimiento solo para su proyecto asignado.",
    icon: UserCheck,
    color: "#94A3B8",
    modulos: ["Portal Cliente (solo lectura)"],
  },
];

export default function RolesRBACPage() {
  return (
    <div
      style={{ padding: "24px", minHeight: "100vh", background: "transparent" }}
    >
      {/* Header */}
      <div style={{ marginBottom: "28px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "4px",
          }}
        >
          <ShieldCheck size={20} color="var(--primary)" />
          <h1
            style={{
              fontSize: "18px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Roles y Permisos
          </h1>
        </div>
        <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: 0 }}>
          Control de acceso basado en roles (RBAC) — ObraPro Chile v1
        </p>
      </div>

      {/* Info banner */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderLeft: "3px solid var(--primary)",
          borderRadius: "8px",
          padding: "12px 16px",
          marginBottom: "24px",
        }}
      >
        <p
          style={{
            fontSize: "12px",
            color: "var(--text-secondary)",
            margin: 0,
            lineHeight: 1.6,
          }}
        >
          En la <strong>Fase 1</strong> del sistema, el dueño de la cuenta tiene
          acceso <strong>SUPER_ADMIN</strong> automáticamente. La asignación de
          roles a miembros del equipo estará disponible en{" "}
          <strong>Fase 2</strong>.
        </p>
      </div>

      {/* Grid de roles */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: "14px",
        }}
      >
        {ROLES.map((rol) => (
          <div
            key={rol.id}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "12px",
              padding: "16px",
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Accent bar */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "3px",
                background: rol.color,
              }}
            />

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "12px",
                marginBottom: "10px",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "8px",
                  background: rol.color + "18",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <rol.icon size={18} color={rol.color} />
              </div>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    marginBottom: "2px",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      margin: 0,
                    }}
                  >
                    {rol.nombre}
                  </h3>
                </div>
                <code
                  style={{
                    fontSize: "9px",
                    color: rol.color,
                    background: rol.color + "15",
                    padding: "1px 6px",
                    borderRadius: "3px",
                    fontFamily: "ui-monospace, monospace",
                  }}
                >
                  {rol.id}
                </code>
              </div>
            </div>

            <p
              style={{
                fontSize: "11px",
                color: "var(--text-secondary)",
                margin: "0 0 10px",
                lineHeight: 1.5,
              }}
            >
              {rol.descripcion}
            </p>

            <div>
              <p
                style={{
                  fontSize: "9.5px",
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  fontWeight: 700,
                  margin: "0 0 6px",
                }}
              >
                Módulos accesibles
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                {rol.modulos.map((m) => (
                  <span
                    key={m}
                    style={{
                      fontSize: "10px",
                      padding: "2px 7px",
                      borderRadius: "4px",
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
