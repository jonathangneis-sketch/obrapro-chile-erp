"use client";

/**
 * PRESUPUESTO GENERAL — Presupuesto Maestro del Proyecto
 * Consolida Partidas/APU encadenado, Estados de Pago (EDP) y Gantt de obra.
 * Wrapper de PanelPresupuestoMaestro (src/components/dashboard/).
 *
 * Antes esta ruta no existía: la tarjeta "Presupuesto General" del hub
 * apuntaba a sí misma (/presupuesto). Conectada 03-07-2026.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { PanelPresupuestoMaestro } from "@/components/dashboard/PanelPresupuestoMaestro";

export default function PresupuestoGeneralPage() {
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
        if (data && typeof data.presupuesto === "number") {
          setPresupuestoBase(data.presupuesto);
        }
      })
      .catch(() => {
        /* silencioso — el panel funciona igual sin este dato */
      });
    return () => {
      activo = false;
    };
  }, [proyectoId]);

  return (
    <div className="relative p-4 @3xl:p-8 @6xl:p-12 max-w-7xl mx-auto">
      <div className="mb-8">
        <Link
          href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto`}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest"
          style={{ color: "var(--text-secondary)" }}
        >
          <ChevronLeft size={14} strokeWidth={2} />
          Presupuesto y Costos
        </Link>
      </div>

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
