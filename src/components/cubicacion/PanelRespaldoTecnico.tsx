"use client";

import { useState } from "react";
import type { LineaCubicacion } from "@/types/cubicacion";
import { X, FileText, CheckCircle, Clock, AlertTriangle, Layers, Copy, Map, BookOpen } from "lucide-react";

interface PanelRespaldoProps {
  linea: LineaCubicacion;
  onClose: () => void;
  onAction: (action: "revisar" | "aprobar" | "recubicar" | "duplicar" | "ver_plano") => void;
}

export function PanelRespaldoTecnico({ linea, onClose, onAction }: PanelRespaldoProps) {
  const [activeTab, setActiveTab] = useState("resumen");

  const tabs = [
    { id: "resumen", label: "Resumen", icon: <FileText size={14} /> },
    { id: "geometria", label: "Geometría", icon: <Layers size={14} /> },
    { id: "eett", label: "EETT", icon: <BookOpen size={14} /> },
    { id: "respaldo", label: "Plano", icon: <Map size={14} /> },
  ];

  return (
    <div className="w-80 border-l flex flex-col h-full bg-gray-50 dark:bg-[#1A1A1A]" style={{ borderColor: "var(--border-subtle)" }}>
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-surface)" }}>
        <div>
          <h3 className="font-bold text-sm">Respaldo Técnico</h3>
          <p className="text-[10px] text-gray-500 font-mono mt-0.5">{linea.id.split("-")[0]}</p>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-md transition-colors">
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b overflow-x-auto" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-gray-300"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 text-xs space-y-6">
        {activeTab === "resumen" && (
          <div className="space-y-4">
            <div>
              <span className="text-[10px] uppercase font-bold text-gray-500">Partida</span>
              <p className="font-semibold">{linea.partidaId}</p>
              <p className="text-[10px] font-mono text-gray-400 mt-0.5">Regla: {linea.reglaCubicacionId}</p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-500">Elemento</span>
                <p className="font-semibold">{linea.referencia.tagElemento || "-"}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-500">Ubicación</span>
                <p>{linea.referencia.ubicacionSnapshot}</p>
                <p className="text-gray-500">Ejes: {linea.referencia.ejesSnapshot}</p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20">
              <span className="text-[10px] uppercase font-bold text-green-700 dark:text-green-400">Cálculo (NCh353)</span>
              <p className="font-mono mt-1 text-green-900 dark:text-green-300">{linea.formulaSnapshot}</p>
              <div className="mt-2 flex items-end justify-between">
                <span className="text-gray-600 dark:text-gray-400">Resultado Neto</span>
                <span className="text-lg font-bold font-mono text-green-700 dark:text-green-400">
                  {linea.resultadoNeto.cantidadNeta} {linea.resultadoNeto.unidadNormativa}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <span className="text-[10px] uppercase font-bold text-gray-500">Estado</span>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${linea.estado === 'APROBADO' ? 'bg-emerald-500' : 'bg-orange-500'}`} />
                <span className="font-semibold">{linea.estado}</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === "geometria" && (
          <div className="space-y-4">
            <h4 className="font-semibold border-b pb-2">Variables de Entrada</h4>
            <div className="grid grid-cols-2 gap-y-3">
              {Object.entries(linea.variablesFormulaSnapshot).map(([k, v]) => (
                <div key={k}>
                  <span className="text-[10px] uppercase font-bold text-gray-500">{k}</span>
                  <p className="font-mono">{v as string}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "eett" && (
          <div className="space-y-4">
             <h4 className="font-semibold border-b pb-2">Especificación Técnica</h4>
             {linea.especificacionTecnica ? (
               <div className="space-y-3">
                 <p className="font-bold">{linea.especificacionTecnica.tipo}</p>
                 <pre className="text-[10px] p-2 rounded bg-gray-100 dark:bg-black/30 overflow-auto">
                   {JSON.stringify(linea.especificacionTecnica, null, 2)}
                 </pre>
               </div>
             ) : (
               <p className="text-gray-500 italic">No hay EETT específica vinculada.</p>
             )}
          </div>
        )}

        {activeTab === "respaldo" && (
          <div className="space-y-4">
            <div className="p-3 border rounded-lg bg-white dark:bg-[#222]">
              <span className="text-[10px] uppercase font-bold text-gray-500">Documento Base</span>
              <p className="font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-2 cursor-pointer hover:underline" onClick={() => onAction("ver_plano")}>
                <Map size={14} /> {linea.referencia.codigoDocumentoSnapshot}
              </p>
              <p className="text-gray-500 mt-1">Revisión: {linea.referencia.revisionSnapshot}</p>
            </div>
            
            <button
              onClick={() => onAction("ver_plano")}
              className="w-full py-2 border border-blue-500 text-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors font-semibold flex justify-center items-center gap-2"
            >
              Abrir Visor PDF
            </button>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t space-y-2" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-surface)" }}>
        <button onClick={() => onAction("duplicar")} className="w-full py-2 border rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors font-semibold flex items-center justify-center gap-2">
          <Copy size={14} /> Duplicar Línea
        </button>
        <button onClick={() => onAction("revisar")} className="w-full py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-semibold flex items-center justify-center gap-2">
          <Clock size={14} /> Enviar a Revisión
        </button>
      </div>
    </div>
  );
}
