"use client";

/**
 * Paso «Cálculo» del flujo guiado de Gas.
 *
 * Muestra el cálculo de pérdidas de carga por fórmula de Renouard (baja presión)
 * o cálculo de red según DS N°66/2007 SEC, y dimensionamiento de cilindros GLP
 * si el tipo de gas es GLP.
 */

import { useMemo, useState } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { ChevronDown, ChevronUp, Calculator } from "lucide-react";
import DimensionamientoGLP from "@/components/engineering/gas/DimensionamientoGLP";
import type { TipoGas } from "@/lib/gas/flujo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { calcularRedGasGuardada } from "@/lib/gas/estadoRedGas";
import TablaTramosGas from "./TablaTramosGas";

interface Props {
  projectId: string;
  tipoGas: TipoGas | "";
  comuna?: string;
  artefactosCount: number;
  tramosCount: number;
}

export default function PasoCalculoGas({
  projectId,
  tipoGas,
  comuna = "",
  artefactosCount,
  tramosCount,
}: Props) {
  const [expandidoGLP, setExpandidoGLP] = useState(tipoGas === "GLP");
  const hayRed = artefactosCount > 0 && tramosCount > 0;
  // Sólo lectura: la red se edita en el paso «Red» (MemoriaGas).
  const { estado: redGuardada } = useEstadoHerramienta<unknown>(
    projectId,
    "gas-proyecto",
    null,
  );
  const red = useMemo(() => calcularRedGasGuardada(redGuardada), [redGuardada]);

  return (
    <div className="grid gap-6">
      {/* Resumen del motor Renouard */}
      <B2BPanel relleno="normal" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calculator size={18} className="text-[var(--primary)]" />
            <h3 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Motor de Cálculo Hidráulico (Renouard DS N°66)
            </h3>
          </div>
          <B2BBadge tono={hayRed ? "ok" : "neutro"}>
            {hayRed ? "Red evaluada" : "Sin red definida"}
          </B2BBadge>
        </div>

        <p className="text-caption text-[var(--text-secondary)]">
          La pérdida de presión (ΔP) se acumula por recorrido, desde el punto de
          abastecimiento hasta cada artefacto, y decide el más desfavorable. La
          pérdida admisible (Tabla VIII) queda «verificar» mientras no se
          contraste con el Diario Oficial.
        </p>

        <div className="grid grid-cols-2 gap-4 @md:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Tipo de Gas
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {tipoGas || "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Tramos en Red
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {tramosCount > 0 ? tramosCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Artefactos
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {artefactosCount > 0 ? artefactosCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Comuna diseño
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {comuna || "—"}
            </span>
          </div>
        </div>
      </B2BPanel>

      {red && red.tramoResults.length > 0 && <TablaTramosGas red={red} />}

      {/* Dimensionamiento de Cilindros GLP (si aplica) */}
      {tipoGas === "GLP" && (
        <div className="grid gap-4">
          <B2BPanel relleno="normal" className="flex items-center justify-between">
            <div>
              <p className="font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Dimensionamiento de Equipo GLP (Cilindros / Batería)
              </p>
              <p className="text-caption text-[var(--text-secondary)]">
                DS N°66/2007 Arts. 62 a 66 — Capacidad de vaporización y
                distancias de seguridad.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpandidoGLP((v) => !v)}
              className="flex items-center gap-2 border border-[var(--border-default)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {expandidoGLP ? (
                <>
                  <ChevronUp size={12} /> Contraer
                </>
              ) : (
                <>
                  <ChevronDown size={12} /> Configurar
                </>
              )}
            </button>
          </B2BPanel>

          {expandidoGLP && (
            <div className="border border-[var(--border-default)]">
              <DimensionamientoGLP
                projectId={projectId}
                comunaProyecto={comuna}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
