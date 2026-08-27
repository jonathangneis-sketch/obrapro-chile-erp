"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import PanelAbastecimientoProyecto from "@/components/abastecimiento/PanelAbastecimientoProyecto";

export default function ProyectoAbastecimientoPage() {
  const params = useParams();
  const proyectoId = params.id as string;

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-gray-200 font-sans p-6 md:p-12">
      <div className="max-w-7xl mx-auto space-y-6">
        <Link
          href={`/dashboard/proyectos/${proyectoId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-gray-300 transition-colors"
        >
          <ChevronLeft size={14} strokeWidth={2} />
          Volver al Proyecto
        </Link>
        
        <PanelAbastecimientoProyecto proyectoId={proyectoId} />
      </div>
    </div>
  );
}
