"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Calculator, List, PieChart, ArrowUpRight } from "lucide-react";

export default function PresupuestoHubPage() {
  const params = useParams();
  const id = params?.id as string;

  const MODULES = [
    {
      title: "Análisis de Precios Unitarios",
      description:
        "Desglose de APU (Materiales, Mano de Obra, Equipos) y márgenes.",
      href: `/dashboard/proyectos/${id}/presupuesto/apu`,
      icon: Calculator,
      accent: "#10b981",
    },
    {
      title: "Itemizado Oficial",
      description:
        "Estructura WBS/EDT, partidas, cantidades y especificaciones.",
      href: `/dashboard/proyectos/${id}/presupuesto/itemizado`,
      icon: List,
      accent: "#2D6BE4",
    },
    {
      title: "Presupuesto General",
      description:
        "Consolidado de costos directos, gastos generales, utilidades y margen.",
      href: `/dashboard/proyectos/${id}/presupuesto/general`,
      icon: PieChart,
      accent: "#f59e0b",
    },
  ];

  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      <div className="relative z-10 mb-16 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "var(--status-success)",
              boxShadow: "0 0 10px rgba(16,185,129,0.8)",
            }}
          />
          <span
            className="text-xs font-bold uppercase tracking-[0.2em]"
            style={{ color: "var(--text-muted)" }}
          >
            Hub del Proyecto
          </span>
        </div>
        <h1
          className="text-4xl md:text-6xl font-black tracking-tighter leading-none"
          style={{ color: "var(--text-primary)" }}
        >
          Presupuesto y{" "}
          <span
            className="italic font-serif font-normal"
            style={{ color: "var(--status-success)" }}
          >
            Costos
          </span>
        </h1>
        <p
          className="text-sm md:text-base max-w-2xl leading-relaxed mt-2"
          style={{ color: "var(--text-secondary)" }}
        >
          Control económico base de la obra. Define, actualiza y gestiona el
          presupuesto meta para controlar las desviaciones.
        </p>
      </div>

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MODULES.map((mod, idx) => (
          <Link
            key={idx}
            href={mod.href}
            className="group relative flex flex-col p-8 rounded-[2rem] overflow-hidden transition-all duration-500 hover:-translate-y-1"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = `${mod.accent}50`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "var(--border-default)";
            }}
          >
            <div className="flex items-start justify-between mb-16 relative z-10">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-500"
                style={{
                  background: `${mod.accent}14`,
                  border: `1px solid ${mod.accent}30`,
                  color: mod.accent,
                }}
              >
                <mod.icon size={26} strokeWidth={1.5} />
              </div>
              <ArrowUpRight
                size={24}
                className="transition-colors duration-300"
                style={{ color: "var(--text-muted)" }}
              />
            </div>
            <div className="mt-auto relative z-10">
              <h3
                className="text-xl md:text-2xl font-bold tracking-tight mb-3"
                style={{ color: "var(--text-primary)" }}
              >
                {mod.title}
              </h3>
              <p
                className="text-sm font-medium leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {mod.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
