"use client";

/**
 * Paso «Alcantarillado» del flujo guiado Sanitario.
 * Muestra el resumen de la red de alcantarillado (UEH, cámaras, pendientes y cotas)
 * y permite expandir MemoriaSanitaria en la pestaña de Alcantarillado.
 */

import { useState } from "react";
import { ChevronDown, ChevronUp, GitBranch } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import MemoriaSanitaria from "@/components/engineering/sanitario/MemoriaSanitaria";

interface Props {
  projectId: string;
  tramosCount: number;
  onConteoChange: (
    artefactosAgua: number,
    tramosAlcantarillado: number,
    propuestos?: number,
  ) => void;
}

export default function PasoAlcantarilladoSanitario({
  projectId,
  tramosCount,
  onConteoChange,
}: Props) {
  const [expandido, setExpandido] = useState(tramosCount === 0);

  return (
    <div className="grid gap-4">
      {/* Resumen */}
      <B2BPanel relleno="normal" className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]">
            <GitBranch size={20} />
          </div>
          <div>
            <span className="block font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
              Red de Alcantarillado y Evacuación (AS)
            </span>
            <span className="block font-mono text-titulo font-bold text-[var(--text-primary)]">
              {tramosCount > 0
                ? `${tramosCount} tramo(s) entre cámaras`
                : "—"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {tramosCount > 0 ? (
            <B2BBadge tono="ok">Red AS definida</B2BBadge>
          ) : (
            <B2BBadge tono="alerta">Agrega tramos de alcantarillado</B2BBadge>
          )}
          <button
            type="button"
            onClick={() => setExpandido((v) => !v)}
            className="flex items-center gap-2 border border-[var(--border-default)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {expandido ? (
              <>
                <ChevronUp size={12} /> Contraer
              </>
            ) : (
              <>
                <ChevronDown size={12} /> Editar red AS
              </>
            )}
          </button>
        </div>
      </B2BPanel>

      {!expandido && (
        <B2BPanel relleno="normal" className="text-caption text-[var(--text-secondary)]">
          Las cámaras de inspección (CI), pendientes hidráulicas (mínimo 3% según RIDAA),
          diámetros (110 mm) y cotas de radier se gestionan en la herramienta expandible.
          Cada par de cámaras consecutivas cuenta como un tramo.
        </B2BPanel>
      )}

      {expandido && (
        <MemoriaSanitaria
          projectId={projectId}
          initialNetwork="ALCANTARILLADO"
          onConteoChange={onConteoChange}
          vista="flujo"
        />
      )}
    </div>
  );
}
