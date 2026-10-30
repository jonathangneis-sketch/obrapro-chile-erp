"use client";

/**
 * Paso «Red» del flujo guiado de Gas.
 *
 * Muestra un resumen de artefactos y tramos ya declarados en MemoriaGas
 * (herramienta histórica), con un enlace «Expandir» a la herramienta completa.
 * No duplica los datos: MemoriaGas es la fuente de verdad para la red.
 *
 * La captura pesada (tabla de tramos, accesorios, isométrico) vive en MemoriaGas.
 * Este paso muestra el resumen y los pendientes.
 */

import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import MemoriaGas from "@/components/engineering/gas/MemoriaGas";

interface Props {
  projectId: string;
  artefactosCount: number;
  tramosCount: number;
  onConteoChange: (artefactos: number, tramos: number, propuestos?: number) => void;
  plantillaId?: string | null;
}

export default function PasoRedGas({
  projectId,
  artefactosCount,
  tramosCount,
  onConteoChange,
  plantillaId = null,
}: Props) {
  const [expandido, setExpandido] = useState(artefactosCount === 0);

  const hayRed = artefactosCount > 0 && tramosCount > 0;

  return (
    <div className="grid gap-4">
      {/* Resumen compacto */}
      <B2BPanel relleno="normal" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Artefactos
            </span>
            <span className="block font-mono text-lg font-bold text-[var(--text-primary)]">
              {artefactosCount > 0 ? artefactosCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Tramos
            </span>
            <span className="block font-mono text-lg font-bold text-[var(--text-primary)]">
              {tramosCount > 0 ? tramosCount : "—"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hayRed ? (
            <B2BBadge tono="ok">Red definida</B2BBadge>
          ) : (
            <B2BBadge tono="alerta">Agrega artefactos y tramos</B2BBadge>
          )}
          <button
            type="button"
            onClick={() => setExpandido((v) => !v)}
            className="flex items-center gap-1 border border-[var(--border-default)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
          >
            {expandido ? (
              <>
                <ChevronUp size={12} aria-hidden /> Contraer
              </>
            ) : (
              <>
                <ChevronDown size={12} aria-hidden /> Expandir herramienta
              </>
            )}
          </button>
        </div>
      </B2BPanel>

      {/* Aviso de fuente única */}
      {!expandido && (
        <B2BPanel relleno="normal">
          <p className="text-xs text-[var(--text-secondary)]">
            La red completa (artefactos, tramos, accesorios e isométrico) se declara en la
            herramienta de gas expandible. Expande para editar.
          </p>
        </B2BPanel>
      )}

      {/* Herramienta MemoriaGas expandida */}
      {expandido && (
        <div className="border border-[var(--border-default)]">
          <MemoriaGas
            projectId={projectId}
            onConteoChange={onConteoChange}
            plantillaId={plantillaId}
          />
        </div>
      )}
    </div>
  );
}
