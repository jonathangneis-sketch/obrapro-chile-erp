"use client";

/**
 * Ingeniería Térmica — herramienta real (antes era una maqueta estática).
 *
 * La página mostraba un select de zona y un input de transmitancia sin estado.
 * El componente MemoriaTermica (1567 líneas: envolvente térmica CEV, cálculo de
 * transmitancia U por elemento, zonificación NCh 853 / OGUC y exportación)
 * existía pero estaba huérfano. Ahora la ruta monta la herramienta real,
 * escopada al proyecto activo.
 */

import { useParams } from "next/navigation";
import MemoriaTermica from "@/components/engineering/thermal/MemoriaTermica";
import { AlertTriangle } from "lucide-react";

export default function TermicoPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="flex flex-col h-full">
      <div className="bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border-b border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] px-6 py-4 flex items-start gap-4">
        <AlertTriangle className="text-[var(--status-warning)] flex-shrink-0 mt-2" size={18} />
        <div className="text-cuerpo">
          <p className="text-[var(--status-warning)] font-semibold mb-2">Módulo en fase de validación técnica</p>
          <p className="text-[var(--text-secondary)]">
            Los cálculos de la envolvente térmica (NCh 853 / OGUC) están sujetos a revisión oficial. 
            No utilizar los resultados para inscripción oficial municipal sin validación por un arquitecto patrocinante.
          </p>
        </div>
      </div>
      <div className="flex-1 overflow-hidden relative">
        <MemoriaTermica projectId={id} />
      </div>
    </div>
  );
}
