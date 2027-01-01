"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import React from "react";
import {
  useAlimentadorState,
  type AlimentadorDeclarado,
} from "@/hooks/useAlimentadorState";
import {
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import type { EvaluacionLicenciaElectrica } from "@/lib/electrico/licenciaInstalador";
import { AlimentadorMemoGenerator } from "@/lib/services/pdf/generators/AlimentadorMemoGenerator";
import { B2BButton } from "@/components/b2b/B2BButton";

export default function MemoriaAlimentador({
  projectId,
  evaluacionLicencia = null,
  embebido = false,
  declarado,
}: {
  projectId?: string;
  /** Licencia del instalador evaluada en el flujo (DS 92); null = sin aviso. */
  evaluacionLicencia?: EvaluacionLicenciaElectrica | null;
  /** En el flujo guiado: sin encabezado propio ni botón de PDF (los documentos salen del último paso). */
  embebido?: boolean;
  /** Largo, potencia y fases ya declarados en el flujo: esos campos son de solo lectura. */
  declarado?: AlimentadorDeclarado;
}) {
  const longitudDeclaradaM = declarado?.longitudM ?? null;
  const { input, result, handleUpdate } = useAlimentadorState(
    projectId,
    declarado,
  );

  const formatNumber = (val: number) =>
    Number.isFinite(val) ? val.toFixed(2) : "0.00";

  const isOverLicense = evaluacionLicencia?.estado === "excede";

  const handleExportPDF = async () => {
    const generator = new AlimentadorMemoGenerator();
    const doc = generator.generate({
      projectName: projectId ? `Proyecto ${projectId.toUpperCase()}` : "Proyecto General",
      date: formatFechaConOpciones(new Date()),
      input: input,
      result: result,
    });
    await doc.save(`Memoria_Alimentador_${projectId || "PROY"}.pdf`);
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
                <div className="w-3 h-3 bg-[var(--status-info)]" />
                <span className="font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                  RIC N°03 / Eléctrica
                </span>
              </div>
              <h1 className="text-titulo @md:text-titulo @3xl:text-titulo @6xl:text-titulo font-mono font-black tracking-tighter text-[var(--text-primary)] uppercase mb-4 leading-none break-words">
                Diseño de Alimentadores
              </h1>
              <p className="font-mono text-caption text-[var(--text-secondary)] leading-relaxed max-w-2xl font-bold">
                VALIDACIÓN DE SECCIÓN, CORRIENTE DE DISEÑO Y CAÍDA DE TENSIÓN
                (REGLA DE ORO).
              </p>
            </div>

            {/* Status Box */}
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-6 flex flex-col md:flex-row items-stretch md:items-center gap-6  @5xl:w-auto w-full">
              <div className="flex items-center gap-4 md:border-r-2 md:border-[var(--text-primary)] md:pr-6">
                {result.cumpleVDrop && result.warnings.length === 0 ? (
                  <CheckCircle2
                    size={32}
                    className="text-[var(--status-success)] shrink-0"
                  />
                ) : (
                  <ShieldAlert
                    size={32}
                    className="text-[var(--status-warning)] shrink-0"
                  />
                )}
                <div className="flex-1">
                  <div className="font-mono text-caption uppercase font-black tracking-wider text-[var(--text-muted)]">
                    Alimentador Principal
                  </div>
                  <div
                    className={`font-mono text-cuerpo font-black uppercase mt-2 ${result.cumpleVDrop && result.warnings.length === 0 ? "text-[var(--status-success)]" : "text-[var(--status-warning)]"}`}
                  >
                    {result.cumpleVDrop && result.warnings.length === 0
                      ? "CUMPLE NORMATIVA"
                      : "OBSERVACIONES"}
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
                {isOverLicense && (
                  <span className="text-caption font-mono font-black px-2 py-2 text-center bg-[var(--status-error)] text-[var(--bg-surface)] w-full">
                    {evaluacionLicencia?.mensaje}
                  </span>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-6">
        {/* Panel de Inputs */}
        <div className="@4xl:col-span-4 bg-[var(--bg-surface)] min-w-0 border-2 border-[var(--text-primary)] p-4 @xl:p-6 flex flex-col gap-4 ">
          <h3 className="text-cuerpo font-black font-mono uppercase border-b-2 border-[var(--text-primary)] pb-2 mb-2 flex items-center justify-between">
            <span>Parámetros</span>
            <span className="text-caption text-[var(--text-muted)]">INPUTS</span>
          </h3>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label htmlFor="memoria-alimentador-destino-tipo-edificio" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                Destino / Tipo Edificio
              </label>
              <select id="memoria-alimentador-destino-tipo-edificio"
                value={input.tipoEdificio}
                onChange={(e) => handleUpdate("tipoEdificio", e.target.value)}
                className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-info)] bg-[var(--bg-surface)]"
              >
                <option value="VIVIENDA">
                  Vivienda (Aplica Factor Demanda)
                </option>
                <option value="COMERCIO">Comercio / Oficina</option>
                <option value="LUGAR_REUNION">Lugar de Reunión</option>
                <option value="INDUSTRIAL">Industrial</option>
              </select>
            </div>

            <div>
              <label className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                Potencia Total Instalada (W)
              </label>
              <input
                type="number"
                readOnly={!!declarado?.potenciaTotalW}
                title={
                  declarado?.potenciaTotalW
                    ? "Suma del cuadro de cargas"
                    : undefined
                }
                value={input.potenciaTotalW}
                onChange={(e) =>
                  handleUpdate(
                    "potenciaTotalW",
                    parseFloat(e.target.value) || 0,
                  )
                }
                className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-info)] transition-colors"
                placeholder="5000"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Longitud (m)
                </label>
                <input
                  type="number"
                  value={input.longitudM}
                  readOnly={!!longitudDeclaradaM}
                  title={
                    longitudDeclaradaM
                      ? "Declarado en el paso «Datos»"
                      : undefined
                  }
                  onChange={(e) =>
                    handleUpdate("longitudM", parseFloat(e.target.value) || 0)
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-info)] transition-colors"
                  placeholder="20"
                />
              </div>
              <div>
                <label htmlFor="memoria-alimentador-fases" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Fases
                </label>
                <select id="memoria-alimentador-fases"
                  value={input.fases}
                  disabled={!!declarado?.fases}
                  onChange={(e) =>
                    handleUpdate("fases", parseInt(e.target.value))
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-info)] bg-[var(--bg-surface)]"
                >
                  <option value={1}>Monofásico (220V)</option>
                  <option value={3}>Trifásico (380V)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="memoria-alimentador-temp-ambiente-c" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  Temp. Ambiente (°C)
                </label>
                <input id="memoria-alimentador-temp-ambiente-c"
                  type="number"
                  value={input.temperaturaAmbC}
                  onChange={(e) =>
                    handleUpdate(
                      "temperaturaAmbC",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-info)] transition-colors"
                />
              </div>
              <div>
                <label htmlFor="memoria-alimentador-n-cond-ducto" className="block text-caption font-bold text-[var(--text-secondary)] font-mono mb-2">
                  N° Cond. Ducto
                </label>
                <input id="memoria-alimentador-n-cond-ducto"
                  type="number"
                  value={input.numCondDucto}
                  onChange={(e) =>
                    handleUpdate("numCondDucto", parseInt(e.target.value) || 0)
                  }
                  className="w-full border-2 border-[var(--text-primary)] p-2 font-mono text-cuerpo focus:outline-none focus:border-[var(--status-info)] transition-colors"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel de Resultados */}
        <div className="@4xl:col-span-8 bg-[var(--bg-elevated)] min-w-0 border-2 border-[var(--text-primary)] p-4 @xl:p-6 flex flex-col gap-6 relative ">
          <h3 className="text-cuerpo font-bold font-mono uppercase border-b-2 border-[var(--text-primary)] pb-2 flex items-center justify-between">
            <span>Resultados Diseño (Regla de Oro)</span>
            <span className="text-caption text-[var(--text-muted)]">
              OUTPUTS
            </span>
          </h3>

          <div className="grid grid-cols-1 @sm:grid-cols-2 @6xl:grid-cols-4 gap-4">
            <div className="min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4">
              <span className="text-caption text-[var(--text-muted)] font-bold uppercase font-mono block">
                Potencia Demandada
              </span>
              <div className="text-titulo font-black text-[var(--text-primary)] font-mono break-all">
                {formatNumber(result.potenciaDemandadaW)}{" "}
                <span className="text-caption text-[var(--text-muted)] font-normal">
                  W
                </span>
              </div>
              <span className="text-caption text-[var(--status-info)] block mt-2">
                F.D. = {formatNumber(result.factorDemanda)}
              </span>
            </div>
            <div className="min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4">
              <span className="text-caption text-[var(--text-muted)] font-bold uppercase font-mono block">
                Corriente Diseño (Id)
              </span>
              <div className="text-titulo font-black text-[var(--text-primary)] font-mono break-all">
                {formatNumber(result.corrienteA)}{" "}
                <span className="text-caption text-[var(--text-muted)] font-normal">
                  A
                </span>
              </div>
            </div>
            <div className="min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4">
              <span className="text-caption text-[var(--text-muted)] font-bold uppercase font-mono block">
                Disyuntor Gral. (In)
              </span>
              <div className="text-titulo font-black text-[var(--text-primary)] font-mono break-all">
                {result.disyuntorAmp}{" "}
                <span className="text-caption text-[var(--text-muted)] font-normal">
                  A
                </span>
              </div>
            </div>
            <div className="min-w-0 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] p-4">
              <span className="text-caption text-[var(--text-muted)] font-bold uppercase font-mono block">
                Ampacidad Cond. (Iz)
              </span>
              <div className="text-titulo font-black text-[var(--text-primary)] font-mono break-all">
                {formatNumber(result.izCorregidaA)}{" "}
                <span className="text-caption text-[var(--text-muted)] font-normal">
                  A
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="min-w-0 p-4 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] flex flex-col justify-center">
              <span className="text-caption font-bold uppercase font-mono text-[var(--text-secondary)] mb-2">
                Sección Conductor Req.
              </span>
              <div className="text-titulo font-black font-mono text-[var(--text-primary)] flex items-baseline gap-2">
                {result.seccionMm2}
                <span className="text-titulo text-[var(--text-muted)]">mm²</span>
              </div>
              <span className="text-caption text-[var(--text-muted)] font-mono uppercase mt-2">
                Tipo: {result.conductorTipo}
              </span>
            </div>

            <div
              className={`p-4 border-2 border-[var(--text-primary)] flex flex-col justify-center ${result.cumpleVDrop ? "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]" : "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]"}`}
            >
              <span className="text-caption font-bold uppercase font-mono text-[var(--text-secondary)] mb-2">
                Caída de Tensión (ΔV)
              </span>
              <div className="text-titulo font-black font-mono tracking-tighter text-[var(--text-primary)] flex items-baseline gap-2">
                {formatNumber(result.voltageDropPct)}
                <span className="text-titulo text-[var(--text-muted)]">%</span>
              </div>
              {result.cumpleVDrop ? (
                <span className="text-caption text-[var(--status-success)] font-mono uppercase font-bold mt-2">
                  ✓ CUMPLE (≤ 3.0%)
                </span>
              ) : (
                <span className="text-caption text-[var(--status-error)] font-mono uppercase font-bold mt-2">
                  ✗ NO CUMPLE (&gt; 3.0%)
                </span>
              )}
            </div>
          </div>

          {/* Validaciones de Regla de Oro */}
          <div className="mt-2">
            <h4 className="text-caption font-bold text-[var(--text-muted)] font-mono uppercase mb-2">
              Validación Normativa:
            </h4>

            {result.warnings.length === 0 ? (
              <div className="flex items-center gap-2 text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] px-4 py-2 border-2 border-[var(--status-success)] font-mono text-caption uppercase font-bold">
                <CheckCircle2 size={16} className="shrink-0" />
                Regla de Oro y Caída de Tensión cumplen exitosamente.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {result.warnings.map((w, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] px-4 py-2 border-2 border-[var(--status-error)] font-mono text-caption uppercase font-bold"
                  >
                    <ShieldAlert size={16} className="shrink-0 mt-2" />
                    <span className="min-w-0 break-words">{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
