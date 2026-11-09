"use client";

import React from "react";
import { useParams } from "next/navigation";
import { BackLink } from "@/components/kernel/BackLink";
import PanelAbastecimientoProyecto from "@/components/abastecimiento/PanelAbastecimientoProyecto";

export default function ProyectoAbastecimientoPage() {
  const params = useParams();
  const proyectoId = params.id as string;

  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-sans p-4 @xl:p-6 @3xl:p-12">
      <div className="max-w-7xl mx-auto space-y-6">
        <BackLink href={`/dashboard/proyectos/${proyectoId}`} label="Volver al Proyecto" />
        
        <PanelAbastecimientoProyecto proyectoId={proyectoId} />
      </div>
    </div>
  );
}
