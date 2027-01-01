"use client";

/**
 * Paso «Revisión RIDAA» del flujo guiado Sanitario.
 * Evalúa el proyecto guardado en el paso Agua / Alcantarillado (no una lista
 * vacía) con VerificacionRIDAA, que da referencia legal por cada chequeo.
 */

import { useMemo } from "react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { TrazabilidadNormativa } from "@/components/engineering/flujo/TrazabilidadNormativa";
import VerificacionRIDAA from "@/components/engineering/sanitario/VerificacionRIDAA";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { datosRevisionSanitario } from "@/lib/sanitario/revisionDatos";

interface Props {
  projectId: string;
}

export default function PasoRevisionSanitario({ projectId }: Props) {
  // Sólo lectura: la red se edita en los pasos Agua y Alcantarillado.
  const { estado: guardado, cargando } = useEstadoHerramienta<unknown>(
    projectId,
    "sanitario-proyecto",
    null,
  );
  const datos = useMemo(() => datosRevisionSanitario(guardado), [guardado]);

  return (
    <div className="grid gap-6">
      <TrazabilidadNormativa especialidad="sanitario" />
      {!cargando && !datos.hayRed && (
        <B2BPanel relleno="normal" className="text-caption text-[var(--text-secondary)]">
          Sin registro de red: no hay artefactos ni tramos guardados. Define la
          red en los pasos Agua y Alcantarillado; hasta entonces los chequeos que
          dependen de ella quedan en «Verificar».
        </B2BPanel>
      )}
      <div className="border border-[var(--border-default)]">
        <VerificacionRIDAA
          projectId={projectId}
          artefactos={datos.artefactos}
          consumoDiarioM3={datos.consumoDiarioM3}
          tramosAlcantarillado={datos.tramosAlcantarillado}
          camaras={datos.camaras}
        />
      </div>
    </div>
  );
}
