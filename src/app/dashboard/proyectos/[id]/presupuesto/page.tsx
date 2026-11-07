"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { PanelPresupuestoMaestro } from "@/components/dashboard/PanelPresupuestoMaestro";

export default function PresupuestoPage() {
  const { proyecto, proyectoId } = useProyectoActivo();
  const [presupuestoBase, setPresupuestoBase] = useState<number | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!proyectoId) return;
    let activo = true;
    const projectRepo = projectApplicationService;
    projectRepo
      .getById(proyectoId)
      .then((data) => {
        if (!activo) return;
        if (!data) return;
        // `presupuesto` solo existía en documentos antiguos; el modelo actual
        // guarda `presupuestoVenta` y `moneda`. Solo se entrega como base en CLP
        // (el panel trabaja en pesos).
        const v = vistaProyecto({ ...(data as unknown as Record<string, unknown>), id: proyectoId });
        if (v.moneda === "CLP" && v.presupuesto > 0) setPresupuestoBase(v.presupuesto);
      })
      .catch(() => {
        /* silencioso */
      });
    return () => {
      activo = false;
    };
  }, [proyectoId]);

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
          presupuestoBase={presupuestoBase}
        />
      )}
    </div>
  );
}
