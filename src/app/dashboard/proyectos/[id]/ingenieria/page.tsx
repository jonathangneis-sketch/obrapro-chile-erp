"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Zap, Droplets, Flame, Thermometer, FlaskConical, Building2, Cpu, MapPin,
  ChevronRight, ExternalLink, Info,
} from "lucide-react";

interface EspecialidadCard {
  id: string;
  nombre: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  normativa: string;
  motor: string;
  href: (id: string) => string;
  tipo: "proyecto" | "global";
  descripcion: string;
  status: "available" | "beta" | "pronto";
}

const ESPECIALIDADES: EspecialidadCard[] = [
  {
    id: "arquitectura",
    nombre: "Arquitectura",
    icon: Building2,
    color: "#2D6BE4",
    bg: "rgba(45,107,228,0.08)",
    normativa: "OGUC / LGUC",
    motor: "Cubicaciones + APU",
    href: (id) => `/dashboard/proyectos/${id}/especialidades/arquitectura`,
    tipo: "proyecto",
    descripcion: "Plantas, elevaciones, cortes. Cubicaciones de arquitectura y requerimientos OGUC.",
    status: "beta",
  },
  {
    id: "estructura",
    nombre: "Estructura",
    icon: FlaskConical,
    color: "#64748B",
    bg: "rgba(100,116,139,0.08)",
    normativa: "NCh433 / NCh430 / NCh1537",
    motor: "Motor estructural",
    href: () => `/dashboard/herramientas/estructural`,
    tipo: "global",
    descripcion: "Cálculo sísmico, vigas, pilares y fundaciones según NCh433:2009 mod. 2012.",
    status: "available",
  },
  {
    id: "electrico",
    nombre: "Eléctrico",
    icon: Zap,
    color: "#F59E0B",
    bg: "rgba(245,158,11,0.08)",
    normativa: "RIC (SEC)",
    motor: "Motor eléctrico unificado",
    href: (id) => `/dashboard/proyectos/${id}/herramientas/electrico`,
    tipo: "proyecto",
    descripcion: "Dimensionamiento de circuitos, protecciones, tableros y empalmes según RIC.",
    status: "available",
  },
  {
    id: "sanitario",
    nombre: "Sanitario",
    icon: Droplets,
    color: "#3B82F6",
    bg: "rgba(59,130,246,0.08)",
    normativa: "RIDAA (MINVU)",
    motor: "Motor sanitario",
    href: () => `/dashboard/herramientas/sanitario`,
    tipo: "global",
    descripcion: "Cálculo de redes de agua potable y alcantarillado domiciliario (RIDAA).",
    status: "available",
  },
  {
    id: "gas",
    nombre: "Gas",
    icon: Flame,
    color: "#FF6B2B",
    bg: "rgba(255,107,43,0.08)",
    normativa: "RIDAA + Norma SEC",
    motor: "Motor gas",
    href: () => `/dashboard/herramientas/gas`,
    tipo: "global",
    descripcion: "Instalaciones de gas natural y GLP. Dimensionamiento de tuberías y consumo.",
    status: "available",
  },
  {
    id: "termico",
    nombre: "Acondicionamiento Térmico",
    icon: Thermometer,
    color: "#8B5CF6",
    bg: "rgba(139,92,246,0.08)",
    normativa: "OGUC Art. 4.1.10",
    motor: "Motor térmico",
    href: () => `/dashboard/herramientas/termico`,
    tipo: "global",
    descripcion: "Cálculo de transmitancia térmica (U) y cumplimiento de zonas climatológicas OGUC.",
    status: "available",
  },
  {
    id: "mecanica-suelos",
    nombre: "Mecánica de Suelos",
    icon: Cpu,
    color: "#A16207",
    bg: "rgba(161,98,7,0.08)",
    normativa: "NCh1534 / NCh1537",
    motor: "Motor geotécnico",
    href: () => `/dashboard/herramientas/mecanica-suelos`,
    tipo: "global",
    descripcion: "Capacidad de carga de suelo, análisis de fundaciones y estudio de mecánica.",
    status: "available",
  },
  {
    id: "topografia",
    nombre: "Topografía",
    icon: MapPin,
    color: "#059669",
    bg: "rgba(5,150,105,0.08)",
    normativa: "INN / IGM",
    motor: "Pendiente integración",
    href: (id) => `/dashboard/proyectos/${id}/especialidades/topografia`,
    tipo: "proyecto",
    descripcion: "Levantamiento topográfico, planimetría y altimetría del terreno.",
    status: "pronto",
  },
];

const STATUS_BADGE: Record<EspecialidadCard["status"], { bg: string; color: string; label: string }> = {
  available: { bg: "rgba(16,185,129,0.1)", color: "#059669", label: "Disponible" },
  beta:      { bg: "rgba(245,158,11,0.1)", color: "#D97706", label: "Beta" },
  pronto:    { bg: "rgba(100,116,139,0.1)", color: "#64748B", label: "Próximamente" },
};

export default function EspecialidadesPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "28px" }}>
        <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 6px", letterSpacing: "-0.02em" }}>
          Especialidades
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0, lineHeight: 1.5 }}>
          Herramientas de cálculo normativo para cada especialidad del proyecto. Los motores de cálculo implementan normativa chilena vigente.
        </p>
      </div>

      {/* Info box */}
      <div style={{ display: "flex", gap: "10px", alignItems: "flex-start", padding: "14px 18px", background: "rgba(45,107,228,0.05)", border: "1px solid rgba(45,107,228,0.18)", borderRadius: "10px", marginBottom: "28px" }}>
        <Info size={14} color="#2D6BE4" style={{ flexShrink: 0, marginTop: "1px" }} />
        <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
          Las especialidades marcadas como <strong style={{ color: "#2D6BE4" }}>Proyecto</strong> usan datos específicos de este proyecto.
          Las marcadas como <strong style={{ color: "#64748B" }}>Global</strong> son herramientas de cálculo normativo compartidas — los resultados no quedan vinculados a este proyecto.
          Próximamente todas tendrán contexto por proyecto.
        </p>
      </div>

      {/* Grid de especialidades */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "18px" }}>
        {ESPECIALIDADES.map(esp => {
          const href = esp.href(id);
          const statusBadge = STATUS_BADGE[esp.status];
          const tipoBadge = esp.tipo === "proyecto"
            ? { bg: "rgba(45,107,228,0.08)", color: "#2D6BE4", label: "Proyecto" }
            : { bg: "rgba(100,116,139,0.08)", color: "#64748B", label: "Global" };

          return (
            <Link
              key={esp.id}
              href={esp.status !== "pronto" ? href : "#"}
              style={{ textDecoration: "none", display: "block", cursor: esp.status === "pronto" ? "not-allowed" : "pointer" }}
            >
              <div style={{
                background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
                borderRadius: "14px", padding: "20px 22px",
                opacity: esp.status === "pronto" ? 0.6 : 1,
                transition: "box-shadow 0.15s, border-color 0.15s",
              }}
                onMouseEnter={e => {
                  if (esp.status !== "pronto") {
                    (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 20px rgba(0,0,0,0.07)";
                    (e.currentTarget as HTMLDivElement).style.borderColor = esp.color + "50";
                  }
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
                  (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border-subtle)";
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
                  {/* Icono */}
                  <div style={{
                    width: "44px", height: "44px", borderRadius: "12px",
                    background: esp.bg, display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    <esp.icon size={20} color={esp.color} />
                  </div>

                  <div style={{ flex: 1 }}>
                    {/* Nombre + badges */}
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "5px", gap: "8px" }}>
                      <span style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.2 }}>{esp.nombre}</span>
                      <div style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
                        <span style={{ fontSize: "9px", fontWeight: 800, padding: "2px 6px", borderRadius: "3px", letterSpacing: "0.06em", ...tipoBadge }}>{tipoBadge.label}</span>
                        <span style={{ fontSize: "9px", fontWeight: 800, padding: "2px 6px", borderRadius: "3px", letterSpacing: "0.06em", ...statusBadge }}>{statusBadge.label}</span>
                      </div>
                    </div>

                    {/* Descripción */}
                    <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "0 0 10px", lineHeight: 1.5 }}>
                      {esp.descripcion}
                    </p>

                    {/* Normativa + motor */}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                      <span style={{ fontSize: "10px", fontWeight: 700, padding: "2px 8px", borderRadius: "4px", background: esp.bg, color: esp.color }}>
                        {esp.normativa}
                      </span>
                      <span style={{ fontSize: "10px", fontWeight: 600, padding: "2px 8px", borderRadius: "4px", background: "rgba(100,116,139,0.08)", color: "#64748B" }}>
                        {esp.motor}
                      </span>
                    </div>

                    {/* CTA */}
                    {esp.status !== "pronto" && (
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: esp.color, fontSize: "12px", fontWeight: 700 }}>
                        Abrir herramienta
                        {esp.tipo === "global" ? <ExternalLink size={12} /> : <ChevronRight size={13} />}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Footer info */}
      <div style={{ marginTop: "32px", padding: "16px 20px", background: "rgba(16,185,129,0.05)", border: "1px solid rgba(16,185,129,0.2)", borderRadius: "10px" }}>
        <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
          <strong style={{ color: "#059669" }}>Motores de cálculo normativos:</strong> Los engines de ObraPro implementan matemáticamente las normas chilenas vigentes — RIC 2002 (SEC), RIDAA 2023 (MINVU), OGUC, NCh433:2009 mod. 2012, NCh430, NCh1537. Las constantes normativas son inmutables y están validadas por tests automáticos. No modificar sin verificación contra la norma oficial.
        </p>
      </div>
    </div>
  );
}
