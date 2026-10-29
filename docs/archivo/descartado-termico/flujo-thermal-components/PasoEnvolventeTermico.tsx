"use client";

/**
 * Paso «Envolvente» del flujo guiado Térmico.
 * Muestra el resumen de elementos de la envolvente y monta MemoriaTermica en un
 * panel plegable para editar capas homogéneas, secciones y ventanas.
 */

import { useState } from "react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import MemoriaTermica from "@/components/engineering/thermal/MemoriaTermica";

interface Props {
  projectId: string;
  elementosCount: number;
  onConteoChange: (elementos: number) => void;
}

export default function PasoEnvolventeTermico({
  projectId,
  elementosCount,
  onConteoChange,
}: Props) {
  const [expandido, setExpandido] = useState(elementosCount === 0);

  return (
    <div className="grid gap-4">
      {/* Resumen */}
      <B2BPanel className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)]">
            <Layers size={20} />
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Envolvente Térmica (NCh 853)
            </span>
            <span className="block font-mono text-lg font-bold text-[var(--text-primary)]">
              {elementosCount > 0 ? `${elementosCount} elementos declarados` : "—"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {elementosCount > 0 ? (
            <B2BBadge tono="ok">Envolvente definida</B2BBadge>
          ) : (
            <B2BBadge tono="alerta">Agrega elementos</B2BBadge>
          )}
          <button
            type="button"
            onClick={() => setExpandido((v) => !v)}
            className="flex items-center gap-1 border border-[var(--border-default)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {expandido ? (
              <>
                <ChevronUp size={12} /> Contraer
              </>
            ) : (
              <>
                <ChevronDown size={12} /> Editar capas y soluciones
              </>
            )}
          </button>
        </div>
      </B2BPanel>

      {!expandido && (
        <B2BPanel className="p-4 text-xs text-[var(--text-secondary)]">
          Las capas de materiales (aislantes, hormigón, yeso-cartón, estucos), orientaciones
          y puentes térmicos se configuran en el editor de envolvente expandible.
        </B2BPanel>
      )}

      {expandido && (
        <div className="border border-[var(--border-default)]">
          <MemoriaTermica
            projectId={projectId}
            onConteoChange={onConteoChange}
          />
        </div>
      )}
    </div>
  );
}
