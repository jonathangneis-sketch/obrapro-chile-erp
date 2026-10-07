"use client";

/**
 * PartidaCardTabs — barra de tabs MAT / MO+LS / HERR con badge de totales
 * y botón contextual de "agregar" por tab. Extraído de PartidaCard.tsx al
 * dividir ese archivo (backlog H4 auditoría ago-2026, 1286 líneas). Sin
 * cambios de comportamiento, solo movimiento de código.
 */

import { Plus } from "lucide-react";
import { MONO, pesos } from "./apuShared";
import { TABS, type APUTab } from "./partidaCardShared";

export default function PartidaCardTabs({
  activeTab,
  onChangeTab,
  matCost,
  moCost,
  herrCost,
  onAddMat,
  onAddMO,
  onAddHerr,
}: {
  activeTab: APUTab;
  onChangeTab: (tab: APUTab) => void;
  matCost: number;
  moCost: number;
  herrCost: number;
  onAddMat: () => void;
  onAddMO: () => void;
  onAddHerr: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {TABS.map((tab) => {
        const active = activeTab === tab.id;
        const Icon = tab.icon;
        // Totales por tab para badge
        const total =
          tab.id === "mat" ? matCost : tab.id === "mo" ? moCost : herrCost;
        return (
          <button
            key={tab.id}
            onClick={() => onChangeTab(tab.id)}
            className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-all"
            style={{
              background: active ? tab.bg : "transparent",
              border: `1px solid ${active ? tab.border : "#E2E8F0"}`,
              color: active ? tab.color : "#64748B",
              boxShadow: active ? `0 1px 8px ${tab.bg}` : "none",
            }}
          >
            <Icon size={9} />
            {tab.label}
            <span
              className="text-[9.5px] font-black px-1 py-0.5 rounded"
              style={{
                background: active ? tab.border : "#F1F5F9",
                color: active ? tab.color : "#64748B",
                fontFamily: MONO,
              }}
            >
              {pesos(total).replace("$ ", "")}
            </span>
          </button>
        );
      })}
      <div className="ml-auto flex items-center gap-1">
        {/* Botón agregar contextual */}
        {activeTab === "mat" && (
          <button
            onClick={onAddMat}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
            style={{
              background: "rgba(14,165,233,0.08)",
              border: "1px solid rgba(14,165,233,0.25)",
              color: "#0EA5E9",
            }}
          >
            <Plus size={8} /> Material
          </button>
        )}
        {activeTab === "mo" && (
          <button
            onClick={onAddMO}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
            style={{
              background: "rgba(249,115,22,0.08)",
              border: "1px solid rgba(249,115,22,0.25)",
              color: "#F97316",
            }}
          >
            <Plus size={8} /> MO
          </button>
        )}
        {activeTab === "herr" && (
          <button
            onClick={onAddHerr}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
            style={{
              background: "rgba(168,85,247,0.08)",
              border: "1px solid rgba(168,85,247,0.25)",
              color: "#A855F7",
            }}
          >
            <Plus size={8} /> Herramienta
          </button>
        )}
      </div>
    </div>
  );
}
