"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DollarSign, FileText, Briefcase, ChevronLeft } from "lucide-react";

export default function PresupuestoHub() {
  const { id } = useParams();

  const MODULES = [
    {
      title: "Presupuesto General (NCh 1156)",
      desc: "Resumen de costos directos, gastos generales, utilidad e impuestos.",
      href: `/dashboard/proyectos/${id}/presupuesto/general`,
      icon: DollarSign,
    },
    {
      title: "Presupuesto Itemizado",
      desc: "Desglose por partidas, subpartidas e ítems con cantidades y PU.",
      href: `/dashboard/proyectos/${id}/presupuesto/itemizado`,
      icon: FileText,
    },
    {
      title: "Análisis de Precios Unitarios (APU)",
      desc: "Análisis detallado de materiales, mano de obra y equipos por partida.",
      href: `/dashboard/proyectos/${id}/presupuesto/apu`,
      icon: Briefcase,
    }
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <Link href={`/dashboard/proyectos/${id}/resumen`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-black mb-8 font-medium transition-colors">
        <ChevronLeft size={16} /> Volver al Resumen del Proyecto
      </Link>
      
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Presupuesto de Obra</h1>
        <p className="text-gray-600 max-w-2xl">Centro de control comercial. Aquí se estructura el costo directo a partir de las cubicaciones y se cierra el presupuesto con la normativa NCh 1156.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {MODULES.map(m => (
          <Link key={m.href} href={m.href} className="block p-6 bg-white border border-gray-200 rounded-xl hover:border-blue-500 hover:shadow-md transition-all group">
            <div className="w-12 h-12 bg-gray-50 text-gray-700 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
              <m.icon size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-blue-700 transition-colors">{m.title}</h3>
            <p className="text-sm text-gray-500 leading-relaxed">{m.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
