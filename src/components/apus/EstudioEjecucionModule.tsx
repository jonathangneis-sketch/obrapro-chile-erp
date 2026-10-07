"use client";

import { toast } from "sonner";
import React, { useState } from "react";
import { useApuPptoStore } from "@/hooks/useApuPptoStore";
import { ObraTab } from "./tabs/ObraTab";
import { ApuTab } from "./tabs/ApuTab";
import { PresupuestoTab } from "./tabs/PresupuestoTab";
import { CostosTab } from "./tabs/CostosTab";
import { EstadosPagoTab } from "./tabs/EstadosPagoTab";
import { ControlTab } from "./tabs/ControlTab";
import { CierreTab } from "./tabs/CierreTab";

type TabId = "obra" | "apu" | "ppto" | "costos" | "ep" | "ctrl" | "cierre";

const TABS = [
  { id: "obra",   label: "Obra" },
  { id: "apu",    label: "1·APU" },
  { id: "ppto",   label: "2·Presupuesto" },
  { id: "costos", label: "3·Costos" },
  { id: "ep",     label: "4·Est.Pago" },
  { id: "ctrl",   label: "5·Control" },
  { id: "cierre", label: "6·Cierre" },
] as const;

export default function EstudioEjecucionModule() {
  const [activeTab, setActiveTab] = useState<TabId>("obra");
  const [exporting, setExporting] = useState(false);

  const handleExcelExport = async () => {
    setExporting(true);
    try {
      // Recalcular antes de exportar para garantizar coherencia
      useApuPptoStore.getState().calcAll();
      useApuPptoStore.getState().syncEpFromPpto();
      
      const state = useApuPptoStore.getState();
      
      // Importación lazy — ExcelJS es grande (~450 KB) y no debe
      // incluirse en el bundle inicial del cliente.
      const { downloadPresupuestoExcel } = await import(
        "@/lib/services/PresupuestoExcelExporter"
      );
      await downloadPresupuestoExcel(state);
    } catch (err) {
      console.error("Error al generar Excel:", err);
      toast.error("No se pudo generar el archivo Excel.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-full bg-[#f4ecda] text-[#2b2318] font-mono">
      {/* ── Top Nav ─────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-50 bg-[#1f1c18] border-b-[3px] border-[var(--primary)] px-4 pt-3">
        <div className="max-w-[1100px] mx-auto flex justify-between items-center mb-2 flex-wrap gap-2">
          <div className="min-w-0">
            <h1 className="text-[#f4ecda] font-oswald text-xl uppercase tracking-wider">OBRA PRO</h1>
            <p className="text-[#cabb96] text-xs mt-1 font-oswald tracking-widest uppercase">
              Estudio + Ejecución · APU · EP
            </p>
          </div>
          <div className="bg-[var(--primary)] text-[#1f1c18] text-[10px] font-bold px-2 py-1 uppercase font-oswald">
            ERP Construcción CL
          </div>
        </div>

        <nav className="max-w-[1100px] mx-auto flex gap-0 overflow-x-auto scrollbar-hide">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabId)}
              className={`flex-shrink-0 text-xs font-bold uppercase tracking-wide px-3 py-3 border-b-[3px] transition-colors whitespace-nowrap font-oswald ${
                activeTab === tab.id
                  ? "text-[#f4ecda] border-[var(--primary)]"
                  : "text-[#cabb96] border-transparent hover:text-[var(--bg-surface)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* ── Main Content ─────────────────────────────────────────────── */}
      <div className="max-w-[1100px] mx-auto w-full p-3 sm:p-4">
        {activeTab === "obra"   && <ObraTab />}
        {activeTab === "apu"    && <ApuTab />}
        {activeTab === "ppto"   && <PresupuestoTab />}
        {activeTab === "costos" && <CostosTab />}
        {activeTab === "ep"     && <EstadosPagoTab />}
        {activeTab === "ctrl"   && <ControlTab />}
        {activeTab === "cierre" && <CierreTab />}
      </div>

      {/* ── Bottom Tray ──────────────────────────────────────────────── */}
      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] lg:bottom-0 mt-auto z-40 bg-[#1f1c18] border-t-[3px] border-[var(--primary)] p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.25)] flex gap-2 justify-center flex-wrap">

        {/* Imprimir / PDF */}
        <button
          onClick={() => window.print()}
          className="bg-[#eee2c6] border-2 border-[#2b2318] px-4 py-2 font-oswald uppercase text-xs font-bold shadow-[2px_2px_0_0_#2b2318] active:translate-y-[1px] active:shadow-[1px_1px_0_0_#2b2318] transition-transform"
        >
          Imprimir / PDF
        </button>

        {/* Exportar Excel */}
        <button
          onClick={handleExcelExport}
          disabled={exporting}
          className={`border-2 border-[#2b2318] px-4 py-2 font-oswald uppercase text-xs font-bold shadow-[2px_2px_0_0_#2b2318] active:translate-y-[1px] active:shadow-[1px_1px_0_0_#2b2318] transition-all flex items-center gap-2 ${
            exporting
              ? "bg-[#cabb96] text-[#5c5138] cursor-wait opacity-70"
              : "bg-[var(--status-success)] text-[#f4ecda] hover:bg-[var(--status-success)]"
          }`}
        >
          {exporting ? (
            <>
              <span className="inline-block w-3 h-3 border-2 border-[#5c5138] border-t-transparent rounded-full animate-spin" />
              Generando…
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="8" y1="13" x2="16" y2="13"/>
                <line x1="8" y1="17" x2="16" y2="17"/>
                <line x1="8" y1="9"  x2="10" y2="9"/>
              </svg>
              Exportar Excel
            </>
          )}
        </button>

        {/* Recalcular */}
        <button
          onClick={() => {
            useApuPptoStore.getState().calcAll();
            useApuPptoStore.getState().syncEpFromPpto();
          }}
          className="bg-[var(--primary)] text-[#f4ecda] border-2 border-[var(--primary)] px-4 py-2 font-oswald uppercase text-xs font-bold shadow-[2px_2px_0_0_#2b2318] active:translate-y-[1px] active:shadow-[1px_1px_0_0_#2b2318] transition-transform"
        >
          Recalcular Todo
        </button>
      </div>
    </div>
  );
}
