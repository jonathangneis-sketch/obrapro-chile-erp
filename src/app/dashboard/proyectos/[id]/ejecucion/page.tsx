"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, ClipboardList, Users, CheckSquare, HardHat, Building2 } from "lucide-react";

export default function EjecucionHub() {
  const { id } = useParams();

  const MODULES = [
    {
      title: "Parte Diario de Obra",
      desc: "Control de asistencia, cuadrillas, maquinaria y novedades diarias.",
      href: `/dashboard/proyectos/${id}/ejecucion/parte-diario`,
      icon: ClipboardList,
    },
    {
      title: "Recursos Humanos",
      desc: "Dotación activa, liquidaciones y control F30-1.",
      href: `/dashboard/proyectos/${id}/ejecucion/rrhh`,
      icon: Users,
    },
    {
      title: "Subcontratos",
      desc: "Contratos, avance y control de subcontratistas en obra.",
      href: `/dashboard/proyectos/${id}/ejecucion/subcontratos`,
      icon: Building2,
    },
    {
      title: "Prevención de Riesgos",
      desc: "Charlas operativas, inspecciones ODI, y control de EPP.",
      // FIX 07-ago-2026: apuntaba a `/ejecucion/sso`, que no existe — la página
      // real vive en `/[id]/sso`. La tarjeta daba 404 (y con ella, el único
      // acceso navegable a Prevención de Riesgos dentro del proyecto).
      href: `/dashboard/proyectos/${id}/sso`,
      icon: HardHat,
    },
    {
      title: "Permisos y Expediente DOM",
      desc: "Seguimiento de permisos municipales y recepciones.",
      href: `/dashboard/proyectos/${id}/ejecucion/expediente-dom`,
      icon: CheckSquare,
    }
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <Link href={`/dashboard/proyectos/${id}/resumen`} className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-8 font-medium transition-colors">
        <ChevronLeft size={16} /> Volver al Resumen del Proyecto
      </Link>
      
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-2">Ejecución y Terreno</h1>
        <p className="text-[var(--text-secondary)] max-w-2xl">Control de la operación diaria. Captura de datos en la trinchera para alimentar el presupuesto y los estados de pago.</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {MODULES.map(m => (
          <Link key={m.href} href={m.href} className="block p-6 bg-[var(--bg-surface)] border border-gray-200 rounded-xl hover:border-blue-500 hover:shadow-md transition-all group">
            <div className="w-12 h-12 bg-[var(--bg-elevated)] text-[var(--text-secondary)] rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
              <m.icon size={24} />
            </div>
            <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2 group-hover:text-blue-700 transition-colors">{m.title}</h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">{m.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
