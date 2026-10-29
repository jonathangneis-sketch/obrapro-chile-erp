"use client";

/**
 * Paso «Revisión RIDAA» del flujo guiado Sanitario.
 * Embebe VerificacionRIDAA, evaluando los artículos del RIDAA DS MOP N°50 con
 * referencia legal por cada chequeo.
 */

import VerificacionRIDAA from "@/components/engineering/sanitario/VerificacionRIDAA";

interface Props {
  projectId: string;
}

export default function PasoRevisionSanitario({ projectId }: Props) {
  return (
    <div className="grid gap-6">
      <div className="border border-[var(--border-default)]">
        <VerificacionRIDAA
          projectId={projectId}
          artefactos={[]}
          consumoDiarioM3={0.6}
          tramosAlcantarillado={[]}
          camaras={[]}
        />
      </div>
    </div>
  );
}
