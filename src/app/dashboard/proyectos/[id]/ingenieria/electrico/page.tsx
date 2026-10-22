"use client";

/**
 * Ingeniería Eléctrica — herramienta real (antes era una maqueta estática).
 *
 * La página tenía inputs con defaultValue sin estado y una tabla de cargas
 * hardcodeada (1200/2500/4000 W) que no usaba el motor `electric.ts` pese a
 * que este está completo y testeado. Ahora monta MemoriaElectrica, que consume
 * useElectricalState (persistencia por proyecto) y corre ElectricalEngine
 * .auditTablero (RIC SEC): secciones, protecciones, caída de tensión y regla
 * de oro con citas normativas reales.
 */

import { useParams } from "next/navigation";
import { useState } from "react";
import MemoriaElectrica from "@/components/engineering/electrico/MemoriaElectrica";
import MemoriaPuestaTierra from "@/components/engineering/electrico/MemoriaPuestaTierra";
import MemoriaAlimentador from "@/components/engineering/electrico/MemoriaAlimentador";
import VerificacionRIC from "@/components/engineering/electrico/VerificacionRIC";
import CortocircuitoRIC from "@/components/engineering/electrico/CortocircuitoRIC";

export default function ElectricoPage() {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<
    "cargas" | "alimentador" | "tierra" | "verificacion" | "cortocircuito"
  >("cargas");
  const [licencia, setLicencia] = useState<"A" | "B" | "C" | "D">("D");

  return (
    <div className="flex flex-col gap-6">
      {/* TABS MENU & LICENSE SELECTOR */}
      <div className="flex flex-col @5xl:flex-row border-b-2 border-[var(--text-primary)] bg-[var(--bg-surface)] @5xl:items-end">
        <div className="flex flex-wrap @5xl:flex-nowrap w-full @5xl:w-auto">
          <button
            onClick={() => setActiveTab("cargas")}
            className={`flex-1 @5xl:flex-none px-4 py-3 font-mono text-[11px] @5xl:text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-colors ${
              activeTab === "cargas"
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-t-2 border-l-2 border-r-2 border-b-0 border-[var(--text-primary)] @5xl:translate-y-[2px]"
                : "bg-[var(--bg-base)] text-[var(--text-muted)] hover:bg-[var(--border-subtle)] border-t-2 border-transparent border-b-2 border-[var(--text-primary)] @5xl:border-b-0"
            }`}
          >
            RIC N°04 - Cargas
          </button>
          <button
            onClick={() => setActiveTab("alimentador")}
            className={`flex-1 @5xl:flex-none px-4 py-3 font-mono text-[11px] @5xl:text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-colors ${
              activeTab === "alimentador"
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-t-2 border-l-2 border-r-2 border-b-0 border-[var(--text-primary)] @5xl:translate-y-[2px]"
                : "bg-[var(--bg-base)] text-[var(--text-muted)] hover:bg-[var(--border-subtle)] border-t-2 border-transparent border-b-2 border-[var(--text-primary)] @5xl:border-b-0"
            }`}
          >
            RIC N°03 - Alimentadores
          </button>
          <button
            onClick={() => setActiveTab("tierra")}
            className={`flex-1 @5xl:flex-none px-4 py-3 font-mono text-[11px] @5xl:text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-colors ${
              activeTab === "tierra"
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-t-2 border-l-2 border-r-2 border-b-0 border-[var(--text-primary)] @5xl:translate-y-[2px]"
                : "bg-[var(--bg-base)] text-[var(--text-muted)] hover:bg-[var(--border-subtle)] border-t-2 border-transparent border-b-2 border-[var(--text-primary)] @5xl:border-b-0"
            }`}
          >
            RIC N°06 - Tierra
          </button>
          <button
            onClick={() => setActiveTab("cortocircuito")}
            className={`flex-1 @5xl:flex-none px-4 py-3 font-mono text-[11px] @5xl:text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-colors ${
              activeTab === "cortocircuito"
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-t-2 border-l-2 border-r-2 border-b-0 border-[var(--text-primary)] @5xl:translate-y-[2px]"
                : "bg-[var(--bg-base)] text-[var(--text-muted)] hover:bg-[var(--border-subtle)] border-t-2 border-transparent border-b-2 border-[var(--text-primary)] @5xl:border-b-0"
            }`}
          >
            RIC N°02 - Cortocircuito
          </button>
          <button
            onClick={() => setActiveTab("verificacion")}
            className={`flex-1 @5xl:flex-none px-4 py-3 font-mono text-[11px] @5xl:text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-colors ${
              activeTab === "verificacion"
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-t-2 border-l-2 border-r-2 border-b-0 border-[var(--text-primary)] @5xl:translate-y-[2px]"
                : "bg-[var(--bg-base)] text-[var(--text-muted)] hover:bg-[var(--border-subtle)] border-t-2 border-transparent border-b-2 border-[var(--text-primary)] @5xl:border-b-0"
            }`}
          >
            Verificación RIC
          </button>

          {licencia !== "D" && (
            <button
              disabled
              className="hidden @5xl:block px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-colors bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-not-allowed relative group border-t-2 border-transparent"
            >
              RIC N°13 - S/E
              <span className="absolute top-1 right-1 text-[9.5px] text-[var(--text-muted)]">
                PRÓX.
              </span>
            </button>
          )}
        </div>

        {/* License Selector pulled to the right side of the tabs row */}
        <div className="flex-1 flex justify-start @5xl:justify-end items-center px-4 py-3 bg-[var(--bg-base)] border-t-2 border-[var(--text-primary)] @5xl:border-t-transparent sm:h-[42px]">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase w-full @5xl:w-auto">
            <span className="font-bold text-[var(--text-muted)]">
              Licencia:
            </span>
            <select
              value={licencia}
              onChange={(e) => setLicencia(e.target.value as any)}
              className="bg-transparent text-[var(--text-primary)] font-bold outline-none cursor-pointer border-b border-dashed border-[var(--border-strong)] hover:border-[var(--text-primary)] flex-1 @5xl:flex-none"
            >
              <option value="D">Clase D (≤ 10 kW)</option>
              <option value="C">Clase C (≤ 100 kW)</option>
              <option value="B">Clase B (≤ 500 kW)</option>
              <option value="A">Clase A (Ilimitado)</option>
            </select>
          </div>
        </div>
      </div>

      {/* CONTENT */}
      {activeTab === "cargas" && (
        <MemoriaElectrica projectId={id} licencia={licencia} />
      )}
      {activeTab === "alimentador" && (
        <MemoriaAlimentador projectId={id} licencia={licencia} />
      )}
      {activeTab === "tierra" && (
        <MemoriaPuestaTierra projectId={id} licencia={licencia} />
      )}
      {activeTab === "cortocircuito" && <CortocircuitoRIC projectId={id} />}
      {activeTab === "verificacion" && <VerificacionRIC projectId={id} />}
    </div>
  );
}
