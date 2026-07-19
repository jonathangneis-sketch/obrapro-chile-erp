"use client";

/**
 * MODELO BIM — PEB (Plan de Ejecución BIM) + Visor 5D
 * Wrapper de PanelBIM (src/components/dashboard/).
 *
 * Antes este componente existía pero no estaba conectado a ninguna ruta.
 * Conectada 03-07-2026.
 */

import React from "react";
import { Box } from "lucide-react";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { PanelBIM } from "@/components/dashboard/PanelBIM";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";

export default function BIMPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  return (
    <EngineeringPageShell
      proyectoId={proyectoId ?? ""}
      titulo="Modelo BIM"
      normativa="ISO 19650 · BIM Chile"
      icon={Box}
      accent="#06b6d4"
      nombreProyecto={proyecto?.nombre}
      tabs={[{ id: "visor", label: "Visor 5D" }]}
      activeTab="visor"
      onTabChange={() => {}}
    >
      {!proyectoId ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Selecciona un proyecto para ver su modelo BIM.
        </p>
      ) : (
        <PanelBIM
          proyectoId={proyectoId}
          proyectoNombre={proyecto?.nombre}
          mandante={proyecto?.mandante}
          region={proyecto?.region}
          superficie={proyecto?.metadatos?.superficieM2}
          tipo={proyecto?.tipo}
        />
      )}
    </EngineeringPageShell>
  );
}
