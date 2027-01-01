"use client";

/**
 * PRESUPUESTO GENERAL — Presupuesto Maestro del Proyecto
 * Consolida Partidas/APU encadenado, Estados de Pago (EDP) y Gantt de obra.
 * Wrapper de PanelPresupuestoMaestro (src/components/dashboard/).
 *
 * Antes esta ruta no existía: la tarjeta "Presupuesto General" del hub
 * apuntaba a sí misma (/presupuesto). Conectada 03-07-2026.
 */

import React from "react";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { PanelPresupuestoMaestro } from "@/components/dashboard/PanelPresupuestoMaestro";

export default function PresupuestoGeneralPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  return (
    <div className="relative p-4 @3xl:p-8 w-full max-w-7xl mx-auto overflow-hidden">
      {!proyectoId ? (
        <p className="text-cuerpo" style={{ color: "var(--text-muted)" }}>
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
