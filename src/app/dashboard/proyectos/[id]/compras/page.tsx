"use client";

import React from "react";
import { useParams } from "next/navigation";
import PanelAbastecimientoProyecto from "@/components/abastecimiento/PanelAbastecimientoProyecto";

export default function ProyectoAbastecimientoPage() {
  const params = useParams();
  const proyectoId = params.id as string;

  return (
    <div className="min-h-full p-4 @xl:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <PanelAbastecimientoProyecto proyectoId={proyectoId} />
      </div>
    </div>
  );
}
