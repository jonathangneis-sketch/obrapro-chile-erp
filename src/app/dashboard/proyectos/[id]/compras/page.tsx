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
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-sans p-4 @xl:p-6 @3xl:p-12">
      <div className="max-w-7xl mx-auto space-y-6">
        <Link
          href={`/dashboard/proyectos/${proyectoId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ChevronLeft size={14} strokeWidth={2} />
          Volver al Proyecto
        </Link>
        
        <PanelAbastecimientoProyecto proyectoId={proyectoId} />
      </div>
    </div>
  );
}
