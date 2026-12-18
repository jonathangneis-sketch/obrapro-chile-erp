"use client";

import React from "react";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { PanelPresupuestoMaestro } from "@/components/dashboard/PanelPresupuestoMaestro";

export default function PresupuestoPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  return (
    <div className="relative p-4 @3xl:p-8 @6xl:p-12 w-full max-w-7xl mx-auto overflow-hidden">
      {!proyectoId ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Selecciona un proyecto para ver su presupuesto maestro.
        </p>
      ) : (
        <PanelPresupuestoMaestro
          proyectoId={proyectoId}
          proyectoNombre={proyecto?.nombre}
        />
      )}
    </div>
  );
}
