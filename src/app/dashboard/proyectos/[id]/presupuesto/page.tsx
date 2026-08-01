"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DollarSign, Briefcase, ChevronLeft } from "lucide-react";

export default function PresupuestoHub() {
  const { id } = useParams();

  // El "Presupuesto Itemizado" se consolidó en el General (NCh 1156): eran la
  // misma vista y la itemizada era una maqueta. Ver presupuesto/itemizado (redirect).
  const MODULES = [
    {
      title: "Presupuesto General (NCh 1156)",
      desc: "Itemizado por capítulos, partidas e ítems, con gastos generales, utilidad e impuestos.",
      href: `/dashboard/proyectos/${id}/presupuesto/general`,
      icon: DollarSign,
    },
    {
      title: "Análisis de Precios Unitarios (APU)",
      desc: "Análisis detallado de materiales, mano de obra y equipos por partida.",
      href: `/dashboard/proyectos/${id}/presupuesto/apu`,
      icon: Briefcase,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <Link
        href={`/dashboard/proyectos/${id}/resumen`}
        className="inline-flex items-center gap-1.5 text-sm mb-8 font-medium transition-colors"
        style={{ color: "var(--text-muted)" }}
      >
        <ChevronLeft size={16} /> Volver al Resumen del Proyecto
      </Link>

      <div className="mb-10">
        <h1
          className="text-3xl font-bold tracking-tight mb-2"
          style={{ color: "var(--text-primary)" }}
        >
          Presupuesto de Obra
        </h1>
        <p className="max-w-2xl" style={{ color: "var(--text-secondary)" }}>
          Centro de control comercial. Aquí se estructura el costo directo a partir de
          las cubicaciones y se cierra el presupuesto con la normativa NCh 1156.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 max-w-3xl">
        {MODULES.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className="group block p-6 rounded-xl border transition-all hover:-translate-y-0.5 hover:shadow-xl"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <div
              className="w-12 h-12 rounded-lg flex items-center justify-center mb-4 border"
              style={{ background: "#3b82f61a", color: "#3b82f6", borderColor: "#3b82f633" }}
            >
              <m.icon size={24} />
            </div>
            <h3
              className="text-lg font-bold mb-2 transition-colors group-hover:text-[var(--primary)]"
              style={{ color: "var(--text-primary)" }}
            >
              {m.title}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {m.desc}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
