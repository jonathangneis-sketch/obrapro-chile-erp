"use client";

/**
 * Ingeniería de Gas — herramienta real (antes era una maqueta estática).
 *
 * La página mostraba inputs con defaultValue sin estado y una tabla hardcodeada,
 * sin usar el motor `@/lib/engines/gas`. El componente MemoriaGas (1866 líneas:
 * cálculo de redes interiores, caída de presión, reguladores, isométrico y
 * exportación) existía pero estaba huérfano — no se renderizaba en ninguna ruta.
 * Ahora la ruta monta la herramienta real, escopada al proyecto activo.
 */

import { useParams } from "next/navigation";
import MemoriaGas from "@/components/engineering/gas/MemoriaGas";
import { AlertTriangle } from "lucide-react";

export default function GasPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="flex flex-col h-full">
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-3 flex items-start gap-3">
        <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={18} />
        <div className="text-sm">
          <p className="text-amber-500 font-semibold mb-0.5">Módulo en fase de validación técnica</p>
          <p className="text-[var(--text-secondary)]">
            Los cálculos del motor Renouard (DS N°66) están sujetos a revisión del instalador SEC certificado. 
            No utilizar los resultados para inscripción oficial sin validación por un profesional competente.
          </p>
        </div>
      </div>
      <div className="flex-1 overflow-hidden relative">
        <MemoriaGas projectId={id} />
      </div>
    </div>
  );
}
