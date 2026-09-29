"use client";

import React from "react";
import { useGroundingState } from "@/hooks/useGroundingState";
import { Download, Calculator, CheckCircle2, AlertTriangle, Info, FileText } from "lucide-react";
import { GroundingMemoGenerator } from "@/lib/services/pdf/generators/GroundingMemoGenerator";

export default function MemoriaPuestaTierra({ projectId, licencia = "D" }: { projectId?: string, licencia?: "A" | "B" | "C" | "D" }) {
  const { input, result, handleUpdate } = useGroundingState(projectId);

  const formatNumber = (val: number) => Number.isFinite(val) ? val.toFixed(2) : "0.00";

  const handleExportPDF = async () => {
    const generator = new GroundingMemoGenerator();
    await generator.generate({
      projectName: projectId ? `Proyecto ${projectId.toUpperCase()}` : "DEMO",
      clientName: "N/A",
      date: new Date().toLocaleDateString("es-CL"),
      input: input,
      result: result,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-8 border-b-2 border-gray-900 pb-8">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 bg-[#F97316]" />
            <span className="font-mono text-[10px] font-black uppercase tracking-widest text-gray-500">
              RIC N°06 / Eléctrica
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-mono font-black tracking-tighter text-gray-900 uppercase mb-4 leading-none">
            Malla de Puesta a Tierra
          </h1>
          <p className="font-mono text-xs text-gray-600 leading-relaxed max-w-2xl font-bold">
            FÓRMULA DE LAURENT — DISEÑO DE SISTEMAS DE PUESTA A TIERRA (PTS / PTP).
          </p>
        </div>
        
        {/* Status Box */}
        <div className="border-2 border-gray-900 bg-white p-5 flex flex-col md:flex-row items-stretch md:items-center gap-6 shadow-[4px_4px_0_0_#111827] xl:w-auto w-full">
          <div className="flex items-center gap-4 md:border-r-2 md:border-gray-900 md:pr-6">
            {result.resistenciaOhm > 0 ? (
              <CheckCircle2 size={32} className="text-emerald-500 shrink-0" />
            ) : (
              <Calculator size={32} className="text-amber-500 shrink-0" />
            )}
            <div className="flex-1">
              <div className="font-mono text-[10px] uppercase font-black tracking-wider text-gray-500">
                Resistencia Calculada
              </div>
              <div className={`font-mono text-sm font-black uppercase mt-1 ${result.resistenciaOhm > 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                {result.resistenciaOhm > 0 ? `${formatNumber(result.resistenciaOhm)} Ω` : "INCOMPLETO"}
              </div>
            </div>
          </div>
          
          <div className="flex flex-col gap-3 md:min-w-[200px] justify-center">
            <button
              onClick={handleExportPDF}
              className="flex items-center justify-center gap-2 bg-[#F97316] text-white px-3 py-2 font-mono text-[10px] font-black uppercase tracking-widest hover:bg-orange-600 transition-colors border-2 border-transparent"
            >
              Memoria PDF
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel de Inputs */}
        <div className="bg-white border-2 border-gray-900 p-6 flex flex-col gap-4 shadow-[4px_4px_0_0_#111827]">
          <h3 className="text-sm font-black font-mono uppercase border-b-2 border-gray-900 pb-2 mb-2 flex items-center justify-between">
            <span>Parámetros de Diseño</span>
            <span className="text-[10px] text-gray-400">INPUTS</span>
          </h3>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 font-mono mb-1">
                Resistividad del Terreno (ρ) [Ω-m]
              </label>
              <input
                type="number"
                value={input.resistividadOhmM}
                onChange={(e) => handleUpdate("resistividadOhmM", parseFloat(e.target.value) || 0)}
                className="w-full border-2 border-gray-900 p-2 font-mono text-sm focus:outline-none focus:border-orange-500 transition-colors"
                placeholder="100"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 font-mono mb-1">
                  Largo Malla (m)
                </label>
                <input
                  type="number"
                  value={input.largoMallaM}
                  onChange={(e) => handleUpdate("largoMallaM", parseFloat(e.target.value) || 0)}
                  className="w-full border-2 border-gray-900 p-2 font-mono text-sm focus:outline-none focus:border-orange-500 transition-colors"
                  placeholder="5"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 font-mono mb-1">
                  Ancho Malla (m)
                </label>
                <input
                  type="number"
                  value={input.anchoMallaM}
                  onChange={(e) => handleUpdate("anchoMallaM", parseFloat(e.target.value) || 0)}
                  className="w-full border-2 border-gray-900 p-2 font-mono text-sm focus:outline-none focus:border-orange-500 transition-colors"
                  placeholder="5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 font-mono mb-1">
                  Reticulado (m)
                </label>
                <input
                  type="number"
                  value={input.reticuladoM}
                  onChange={(e) => handleUpdate("reticuladoM", parseFloat(e.target.value) || 0)}
                  className="w-full border-2 border-gray-900 p-2 font-mono text-sm focus:outline-none focus:border-orange-500 transition-colors"
                  placeholder="1"
                  step="0.5"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 font-mono mb-1">
                  Tipo de Sistema
                </label>
                <select
                  value={input.tipoPuestaTierra}
                  onChange={(e) => handleUpdate("tipoPuestaTierra", e.target.value)}
                  className="w-full border-2 border-gray-900 p-2 font-mono text-sm focus:outline-none focus:border-orange-500 bg-white"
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
        <div className="bg-gray-50 border-2 border-gray-900 p-6 flex flex-col gap-4 relative shadow-[4px_4px_0_0_#111827]">
          <h3 className="text-sm font-bold font-mono uppercase border-b-2 border-gray-900 pb-2 mb-2 flex items-center justify-between">
            <span>Resultados Malla</span>
            <span className="text-[10px] text-gray-400">OUTPUTS</span>
          </h3>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="bg-white border-2 border-gray-900 p-3">
              <span className="text-[10px] text-gray-500 font-bold uppercase font-mono block">Área Malla</span>
              <div className="text-xl font-black text-gray-900 font-mono">
                {formatNumber(result.areaM2)} <span className="text-xs text-gray-500 font-normal">m²</span>
              </div>
            </div>
            <div className="bg-white border-2 border-gray-900 p-3">
              <span className="text-[10px] text-gray-500 font-bold uppercase font-mono block">Largo Conductor</span>
              <div className="text-xl font-black text-gray-900 font-mono">
                {formatNumber(result.longitudTotalConductorM)} <span className="text-xs text-gray-500 font-normal">m</span>
              </div>
            </div>
          </div>

          <div className={`p-4 border-2 border-gray-900 flex flex-col items-center justify-center py-8 ${result.cumpleNorma ? 'bg-[#f0fdf4]' : 'bg-[#fef2f2]'}`}>
            <span className="text-xs font-bold uppercase font-mono text-gray-600 mb-2">Resistencia Calculada (Laurent)</span>
            <div className="text-5xl font-black font-mono tracking-tighter text-gray-900 flex items-baseline gap-2">
              {formatNumber(result.resistenciaOhm)}
              <span className="text-2xl text-gray-500">Ω</span>
            </div>
            
            <div className="mt-6">
              {result.cumpleNorma ? (
                <div className="flex items-center gap-2 text-green-700 bg-green-100 px-4 py-2 border-2 border-green-700 font-mono font-bold text-sm uppercase">
                  <CheckCircle2 size={18} />
                  Cumple Norma (≤ {result.limiteNormativoOhm}Ω)
                </div>
              ) : (
                <div className="flex items-center gap-2 text-red-700 bg-red-100 px-4 py-2 border-2 border-red-700 font-mono font-bold text-sm uppercase">
                  <AlertTriangle size={18} />
                  No Cumple (Excede {result.limiteNormativoOhm}Ω)
                </div>
              )}
            </div>
          </div>

          {!result.cumpleNorma && result.recomendaciones.length > 0 && (
            <div className="mt-2 p-3 bg-red-50 border-l-4 border-red-500">
              <div className="flex gap-2 items-start">
                <Info size={16} className="text-red-600 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-red-800 uppercase font-mono">Recomendaciones:</span>
                  {result.recomendaciones.map((r, i) => (
                    <span key={i} className="text-xs text-red-700 font-mono block">• {r}</span>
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
