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
    <div className="min-h-screen bg-[var(--text-primary)] text-[var(--bg-surface)] font-sans p-6 md:p-12">
      <div className="max-w-7xl mx-auto space-y-6">
        <Link
          href={`/dashboard/proyectos/${proyectoId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-muted)] transition-colors"
        >
          <ChevronLeft size={14} strokeWidth={2} />
          Volver al Proyecto
        </Link>
        
        <PanelAbastecimientoProyecto proyectoId={proyectoId} />
      </div>
    </div>
  );
}
