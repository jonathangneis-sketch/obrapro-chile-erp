"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import React from "react";
import { useGroundingState } from "@/hooks/useGroundingState";
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";
import { GroundingMemoGenerator } from "@/lib/services/pdf/generators/GroundingMemoGenerator";
import { B2BButton } from "@/components/b2b/B2BButton";

export default function MemoriaPuestaTierra({
  projectId,
  embebido = false,
}: {
  projectId?: string;
  /** En el flujo guiado: sin encabezado propio ni botón de PDF (los documentos salen del último paso). */
  embebido?: boolean;
}) {
  const { input, result, handleUpdate } = useGroundingState(projectId);

  const formatNumber = (val: number) =>
    Number.isFinite(val) ? val.toFixed(2) : "0.00";

  const handleExportPDF = async () => {
    const generator = new GroundingMemoGenerator();
    const doc = generator.generate({
      projectName: projectId ? `Proyecto ${projectId.toUpperCase()}` : "Proyecto General",
      clientName: "Cliente sin registrar",
      date: formatFechaConOpciones(new Date()),
      input: input,
      result: result,
    });
    await doc.save(`Memoria_Puesta_Tierra_${projectId || "PROY"}.pdf`);
  };

  return (
    <div
      className={
        embebido
          ? "w-full flex flex-col gap-6"
          : "w-full max-w-7xl mx-auto px-4 @3xl:px-10 py-8 flex flex-col gap-6"
      }
    >
      {!embebido && (
        <>
          {/* Header */}
          <div className="flex flex-col @5xl:flex-row @5xl:items-start justify-between gap-8 border-b-2 border-[var(--text-primary)] pb-8">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-[var(--primary)]" />
                <span className="font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                  RIC N°06 / Eléctrica
                </span>
              </div>
              <h1 className="text-titulo @md:text-titulo @3xl:text-titulo @6xl:text-titulo font-mono font-black tracking-tighter text-[var(--text-primary)] uppercase mb-4 leading-none break-words">
                Malla de Puesta a Tierra
              </h1>
              <p className="font-mono text-caption text-[var(--text-secondary)] leading-relaxed max-w-2xl font-bold">
                FÓRMULA DE LAURENT — DISEÑO DE SISTEMAS DE PUESTA A TIERRA (PTS
                / PTP).
              </p>
            </div>

            {/* Status Box */}
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-6 flex flex-col md:flex-row items-stretch md:items-center gap-6  @5xl:w-auto w-full">
              <div className="flex items-center gap-4 md:border-r-2 md:border-[var(--text-primary)] md:pr-6">
                {result.resistenciaOhm > 0 ? (
                  <CheckCircle2
                    size={32}
                    className="text-[var(--status-success)] shrink-0"
                  />
                ) : (
                  <Calculator
                    size={32}
                    className="text-[var(--status-warning)] shrink-0"
                  />
                )}
                <div className="flex-1">
                  <div className="font-mono text-caption uppercase font-black tracking-wider text-[var(--text-muted)]">
                    Resistencia Calculada
                  </div>
                  <div
                    className={`font-mono text-cuerpo font-black uppercase mt-2 ${result.resistenciaOhm > 0 ? "text-[var(--status-success)]" : "text-[var(--status-warning)]"}`}
                  >
                    {result.resistenciaOhm > 0
                      ? `${formatNumber(result.resistenciaOhm)} Ω`
                      : "INCOMPLETO"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 md:min-w-[200px] justify-center">
                <B2BButton
                  onClick={handleExportPDF}
                  className="flex"
                >
                  Memoria PDF
                </B2BButton>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">
        {/* Panel de Inputs */}
        <div className="bg-[var(--bg-surface)] min-w-0 border-2 border-[var(--text-primary)] p-4 @xl:p-6 flex flex-col gap-4 ">
          <h3 className="text-cuerpo font-black font-mono uppercase border-b-2 border-[var(--text-primary)] pb-2 mb-2 flex items-center justify-between">
            <span>Parámetros de Diseño</span>
            <span className="text-caption text-[var(--text-muted)]">INPUTS</span>
          </h3>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label htmlFor="memoria-puesta-tierra-resistividad-del-terreno-m" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                Resistividad del Terreno (ρ) [Ω-m]
              </label>
              <input id="memoria-puesta-tierra-resistividad-del-terreno-m"
                type="number"
                value={input.resistividadOhmM}
                onChange={(e) =>
                  handleUpdate(
                    "resistividadOhmM",
                    parseFloat(e.target.value) || 0,
                  )
                }
                className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-warning)] transition-colors"
                placeholder="100"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="memoria-puesta-tierra-largo-malla-m" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Largo Malla (m)
                </label>
                <input id="memoria-puesta-tierra-largo-malla-m"
                  type="number"
                  value={input.largoMallaM}
                  onChange={(e) =>
                    handleUpdate("largoMallaM", parseFloat(e.target.value) || 0)
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-warning)] transition-colors"
                  placeholder="5"
                />
              </div>
              <div>
                <label htmlFor="memoria-puesta-tierra-ancho-malla-m" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Ancho Malla (m)
                </label>
                <input id="memoria-puesta-tierra-ancho-malla-m"
                  type="number"
                  value={input.anchoMallaM}
                  onChange={(e) =>
                    handleUpdate("anchoMallaM", parseFloat(e.target.value) || 0)
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-warning)] transition-colors"
                  placeholder="5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="memoria-puesta-tierra-reticulado-m" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Reticulado (m)
                </label>
                <input id="memoria-puesta-tierra-reticulado-m"
                  type="number"
                  value={input.reticuladoM}
                  onChange={(e) =>
                    handleUpdate("reticuladoM", parseFloat(e.target.value) || 0)
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-warning)] transition-colors"
                  placeholder="1"
                  step="0.5"
                />
              </div>
              <div>
                <label htmlFor="memoria-puesta-tierra-tipo-de-sistema" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Tipo de Sistema
                </label>
                <select id="memoria-puesta-tierra-tipo-de-sistema"
                  value={input.tipoPuestaTierra}
                  onChange={(e) =>
                    handleUpdate("tipoPuestaTierra", e.target.value)
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-warning)] bg-[var(--bg-surface)]"
                >
                  <option value="Proteccion_BT">Protección BT (≤20Ω)</option>
                  <option value="Servicio_BT">Servicio BT (≤20Ω)</option>
                  <option value="Subestacion_MT">Subestación (≤5Ω)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Panel de Resultados */}
        <div className="bg-[var(--bg-elevated)] min-w-0 border-2 border-[var(--text-primary)] p-4 @xl:p-6 flex flex-col gap-4 relative ">
          <h3 className="text-cuerpo font-bold font-mono uppercase border-b-2 border-[var(--text-primary)] pb-2 mb-2 flex items-center justify-between">
            <span>Resultados Malla</span>
            <span className="text-caption text-[var(--text-muted)]">
              OUTPUTS
            </span>
          </h3>

          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4 mb-4">
            <div className="min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4">
              <span className="text-caption text-[var(--text-muted)] font-bold uppercase font-mono block">
                Área Malla
              </span>
              <div className="text-titulo font-black text-[var(--text-primary)] font-mono break-all">
                {formatNumber(result.areaM2)}{" "}
                <span className="text-caption text-[var(--text-muted)] font-normal">
                  m²
                </span>
              </div>
            </div>
            <div className="min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4">
              <span className="text-caption text-[var(--text-muted)] font-bold uppercase font-mono block">
                Largo Conductor
              </span>
              <div className="text-titulo font-black text-[var(--text-primary)] font-mono break-all">
                {formatNumber(result.longitudTotalConductorM)}{" "}
                <span className="text-caption text-[var(--text-muted)] font-normal">
                  m
                </span>
              </div>
            </div>
          </div>

          <div
            className={`p-4 border-2 border-[var(--text-primary)] flex flex-col items-center justify-center py-8 ${result.cumpleNorma ? "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]" : "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]"}`}
          >
            <span className="text-caption font-bold uppercase font-mono text-[var(--text-secondary)] mb-2">
              Resistencia Calculada (Laurent)
            </span>
            <div className="text-titulo @md:text-titulo font-black font-mono tracking-tighter text-[var(--text-primary)] flex flex-wrap justify-center items-baseline gap-2 max-w-full break-all">
              {formatNumber(result.resistenciaOhm)}
              <span className="text-titulo text-[var(--text-muted)]">Ω</span>
            </div>

            <div className="mt-6">
              {result.cumpleNorma ? (
                <div className="flex items-center gap-2 text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] px-4 py-2 border-2 border-[var(--status-success)] font-mono font-bold text-cuerpo uppercase">
                  <CheckCircle2 size={18} className="shrink-0" />
                  Cumple Norma (≤ {result.limiteNormativoOhm}Ω)
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] px-4 py-2 border-2 border-[var(--status-error)] font-mono font-bold text-cuerpo uppercase">
                  <AlertTriangle size={18} className="shrink-0" />
                  No Cumple (Excede {result.limiteNormativoOhm}Ω)
                </div>
              )}
            </div>
          </div>

          {!result.cumpleNorma && result.recomendaciones.length > 0 && (
            <div className="mt-2 p-4 bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-l-4 border-[var(--status-error)]">
              <div className="flex gap-2 items-start">
                <Info
                  size={16}
                  className="text-[var(--status-error)] shrink-0 mt-2"
                />
                <div className="flex flex-col gap-2">
                  <span className="text-caption font-bold text-[var(--status-error)] uppercase font-mono">
                    Recomendaciones:
                  </span>
                  {result.recomendaciones.map((r, i) => (
                    <span
                      key={i}
                      className="text-caption text-[var(--status-error)] font-mono block break-words"
                    >
                      • {r}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
