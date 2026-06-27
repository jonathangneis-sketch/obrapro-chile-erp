"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Zap, Droplets, Flame, Thermometer, FlaskConical, Building2, Cpu, MapPin,
  ChevronRight, Info,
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
  descripcion: string;
  status: "available" | "pronto";
}

const ESPECIALIDADES: EspecialidadCard[] = [
  {
    id: "electrico",
    nombre: "Eléctrico",
    icon: Zap,
    color: "#F59E0B",
    bg: "rgba(245,158,11,0.08)",
    normativa: "RIC (SEC)",
    motor: "Motor eléctrico + Unifilar",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/electrico`,
    descripcion: "Cuadro de cargas, circuitos, conductores, tableros y diagrama unifilar. Motor RIC 2002 SEC.",
    status: "available",
  },
  {
    id: "sanitario",
    nombre: "Sanitario",
    icon: Droplets,
    color: "#0EA5E9",
    bg: "rgba(14,165,233,0.08)",
    normativa: "RIDAA (MINVU)",
    motor: "Motor hidráulico",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/sanitario`,
    descripcion: "Agua potable fría y caliente, caudales UEH y tuberías según RIDAA 2023.",
    status: "available",
  },
  {
    id: "gas",
    nombre: "Gas",
    icon: Flame,
    color: "#F97316",
    bg: "rgba(249,115,22,0.08)",
    normativa: "DS N°66 / Norma SEC",
    motor: "Motor gas DS 66",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/gas`,
    descripcion: "Red de gas domiciliario. Caudales, presiones, tuberías y verificación SEC.",
    status: "available",
  },
  {
    id: "termico",
    nombre: "Acondicionamiento Térmico",
    icon: Thermometer,
    color: "#8B5CF6",
    bg: "rgba(139,92,246,0.08)",
    normativa: "OGUC Art. 4.1.10 / NCh853",
    motor: "Motor térmico MINVU",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/termico`,
    descripcion: "Envolvente térmica, transmitancia U, zonas climáticas y cumplimiento MINVU.",
    status: "available",
  },
  {
    id: "estructural",
    nombre: "Estructural",
    icon: FlaskConical,
    color: "#64748B",
    bg: "rgba(100,116,139,0.08)",
    normativa: "NCh433 / NCh430 / NCh1537",
    motor: "Motor NCh433:2009",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/estructural`,
    descripcion: "Cálculo sísmico, vigas, pilares y fundaciones según NCh433:2009 mod. 2012.",
    status: "available",
  },
  {
    id: "cubicacion",
    nombre: "Cubicaciones",
    icon: Building2,
    color: "#2D6BE4",
    bg: "rgba(45,107,228,0.08)",
    normativa: "NCh 353",
    motor: "Motor cubicación",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/cubicacion`,
    descripcion: "Cubicación de obra por partidas según NCh 353. Integración con APU e itemizado.",
    status: "available",
  },
  {
    id: "mecsuelos",
    nombre: "Mecánica de Suelos",
    icon: Cpu,
    color: "#64748B",
    bg: "rgba(100,116,139,0.08)",
    normativa: "NCh1537 / NCh433",
    motor: "Motor suelos",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/mecanica-suelos`,
    descripcion: "Capacidad portante, asentamientos y clasificación de suelos según normativa chilena.",
    status: "pronto",
  },
  {
    id: "topografia",
    nombre: "Topografía",
    icon: MapPin,
    color: "#10B981",
    bg: "rgba(16,185,129,0.08)",
    normativa: "Reglamento IGM",
    motor: "Motor topográfico",
    href: (id) => `/dashboard/proyectos/${id}/ingenieria/topografia`,
    descripcion: "Levantamientos topográficos, curvas de nivel, volúmenes de corte y relleno.",
    status: "pronto",
  },
];

const STATUS_BADGE: Record<EspecialidadCard["status"], { bg: string; color: string; label: string }> = {
  available: { bg: "rgba(16,185,129,0.1)", color: "#059669", label: "Activo" },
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
          Todos los cálculos quedan vinculados a este proyecto. Los motores implementan normativa chilena vigente — RIC, RIDAA, OGUC, NCh433. Los resultados se exportan como memorias técnicas PDF.
        </p>
      </div>

      {/* Grid de especialidades */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "18px" }}>
        {ESPECIALIDADES.map(esp => {
          const href = esp.href(id);
          const statusBadge = STATUS_BADGE[esp.status];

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
                  <div style={{
                    width: "44px", height: "44px", borderRadius: "12px",
                    background: esp.bg, display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    <esp.icon size={20} color={esp.color} />
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "5px", gap: "8px" }}>
                      <span style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.2 }}>{esp.nombre}</span>
                      <span style={{ fontSize: "9px", fontWeight: 800, padding: "2px 7px", borderRadius: "3px", letterSpacing: "0.06em", flexShrink: 0, ...statusBadge }}>{statusBadge.label}</span>
                    </div>

                    <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "0 0 10px", lineHeight: 1.5 }}>
                      {esp.descripcion}
                    </p>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                      <span style={{ fontSize: "10px", fontWeight: 700, padding: "2px 8px", borderRadius: "4px", background: esp.bg, color: esp.color }}>
                        {esp.normativa}
                      </span>
                      <span style={{ fontSize: "10px", fontWeight: 600, padding: "2px 8px", borderRadius: "4px", background: "rgba(100,116,139,0.08)", color: "#64748B" }}>
                        {esp.motor}
                      </span>
                    </div>

                    {esp.status !== "pronto" && (
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: esp.color, fontSize: "12px", fontWeight: 700 }}>
                        Abrir herramienta <ChevronRight size={13} />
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
