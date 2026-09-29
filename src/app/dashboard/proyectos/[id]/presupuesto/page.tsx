"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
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
    const projectRepo = new ProjectRepository();
    projectRepo
      .getById(proyectoId)
      .then((data) => {
        if (!activo) return;
        if (data && typeof data.presupuesto === "number") {
          setPresupuestoBase(data.presupuesto);
        }
      })
      .catch(() => {
        /* silencioso */
      });
    return () => {
      activo = false;
    };
  }, [proyectoId]);

  return (
    <div className="relative min-h-screen p-4 md:p-12 lg:p-16 w-full max-w-7xl mx-auto overflow-hidden">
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
