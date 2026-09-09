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
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-3 flex items-start gap-3">
        <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={18} />
        <div className="text-sm">
          <p className="text-amber-500 font-semibold mb-0.5">Módulo en fase de validación técnica</p>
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
