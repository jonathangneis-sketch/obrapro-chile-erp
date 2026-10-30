"use client";

/**
 * Paso «Agua Potable» del flujo guiado Sanitario.
 * Muestra el resumen de la red de agua potable (QI, QMP, diámetros) y permite
 * expandir MemoriaSanitaria en la pestaña de Agua Fría / Caliente.
 */

import { useState } from "react";
import { ChevronDown, ChevronUp, Droplet } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import MemoriaSanitaria from "@/components/engineering/sanitario/MemoriaSanitaria";

interface Props {
  projectId: string;
  artefactosCount: number;
  onConteoChange: (
    artefactosAgua: number,
    tramosAlcantarillado: number,
    propuestos?: number,
  ) => void;
  plantillaId?: string | null;
}

export default function PasoAguaSanitario({
  projectId,
  artefactosCount,
  onConteoChange,
  plantillaId = null,
}: Props) {
  const [expandido, setExpandido] = useState(artefactosCount === 0);

  return (
    <div className="grid gap-4">
      {/* Resumen */}
      <B2BPanel relleno="normal" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)]">
            <Droplet size={20} />
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Red de Agua Potable (AP)
            </span>
            <span className="block font-mono text-lg font-bold text-[var(--text-primary)]">
              {artefactosCount > 0 ? `${artefactosCount} artefactos declarados` : "—"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {artefactosCount > 0 ? (
            <B2BBadge tono="ok">Red AP definida</B2BBadge>
          ) : (
            <B2BBadge tono="alerta">Agrega artefactos AP</B2BBadge>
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
                <ChevronDown size={12} /> Editar red AP
              </>
            )}
          </button>
        </div>
      </B2BPanel>

      {!expandido && (
        <B2BPanel relleno="normal" className="text-xs text-[var(--text-secondary)]">
          La red de agua potable (agua fría y caliente, fittings y presiones de llegada)
          se gestiona en la herramienta expandible. Expande para editar tramos y diámetros.
        </B2BPanel>
      )}

      {expandido && (
        <div className="border border-[var(--border-default)]">
          <MemoriaSanitaria
            projectId={projectId}
            initialNetwork="AGUA_FRIA"
            onConteoChange={onConteoChange}
            plantillaId={plantillaId}
          />
        </div>
      )}
    </div>
  );
}
