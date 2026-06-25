"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { APU, APUDetail, ResourceCategory, ResourceSnapshot } from "@/types/apu";
import { Save, Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import ResourcePickerModal from "./ResourcePickerModal";

interface APUCanvasProps {
  initialApu: APU;
}

export default function APUCanvas({ initialApu }: APUCanvasProps) {
  const [apu, setApu] = useState<APU>(initialApu);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [savingState, setSavingState] = useState<"IDLE" | "SAVING" | "SAVED" | "ERROR">("IDLE");
  const [lastSavedTime, setLastSavedTime] = useState<string>("");
  
  // Track first render to avoid auto-saving immediately on mount
  const isFirstRender = useRef(true);

  // Auto-Save Effect
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const timer = setTimeout(() => {
      saveApu(apu);
    }, 1500); // Debounce 1.5s

    return () => clearTimeout(timer);
  }, [apu]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveApu = async (currentApu: APU) => {
    setSavingState("SAVING");
    try {
      const res = await fetch(`/api/apus/${currentApu.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer DUMMY_TOKEN" },
        body: JSON.stringify(currentApu)
      });
      if (res.ok) {
        const savedApu = await res.json();
        // Update local state with recalculated values from server if any
        setApu(prev => ({ ...prev, costoDirecto: savedApu.costoDirecto, actualizadoEn: savedApu.actualizadoEn }));
        setSavingState("SAVED");
        setLastSavedTime(new Date().toLocaleTimeString());
        setTimeout(() => setSavingState("IDLE"), 3000);
      } else {
        setSavingState("ERROR");
      }
    } catch {
      setSavingState("ERROR");
    }
  };

  const handleUpdateHeader = (field: keyof APU, value: any) => {
    setApu(prev => ({ ...prev, [field]: value }));
  };

  const handleAddResource = (snapshot: ResourceSnapshot) => {
    const newDetail: APUDetail = {
      id: Math.random().toString(36).substring(7),
      recurso: snapshot,
      rendimiento: 1,
      factorAjuste: 1.00, // Starts at 1.00 (0% merma)
      subtotal: 0 // Will be calculated by server
    };
    
    // Optimistic calculation
    const factorLeyes = snapshot.categoria === "MANO_OBRA" ? (1 + apu.leyesSocialesPct) : 1;
    newDetail.subtotal = Math.round(newDetail.rendimiento * newDetail.factorAjuste * snapshot.precioSnapshot * factorLeyes);

    setApu(prev => ({
      ...prev,
      detalles: [...prev.detalles, newDetail],
      costoDirecto: prev.costoDirecto + newDetail.subtotal
    }));
    setIsModalOpen(false);
  };

  const handleUpdateDetail = (detailId: string, field: keyof APUDetail, value: number) => {
    setApu(prev => {
      const newDetails = prev.detalles.map(d => {
        if (d.id === detailId) {
          const updated = { ...d, [field]: value };
          // Optimistic subtotal calculation
          const factorLeyes = updated.recurso.categoria === "MANO_OBRA" ? (1 + prev.leyesSocialesPct) : 1;
          updated.subtotal = Math.round(updated.rendimiento * updated.factorAjuste * updated.recurso.precioSnapshot * factorLeyes);
          return updated;
        }
        return d;
      });

      const newTotal = newDetails.reduce((sum, d) => sum + d.subtotal, 0);

      return {
        ...prev,
        detalles: newDetails,
        costoDirecto: newTotal
      };
    });
  };

  const handleDeleteDetail = (detailId: string) => {
    setApu(prev => {
      const newDetails = prev.detalles.filter(d => d.id !== detailId);
      const newTotal = newDetails.reduce((sum, d) => sum + d.subtotal, 0);
      return { ...prev, detalles: newDetails, costoDirecto: newTotal };
    });
  };

  const renderCategory = (title: string, category: ResourceCategory) => {
    const items = apu.detalles.filter(d => d.recurso.categoria === category);
    const categorySubtotal = items.reduce((sum, d) => sum + d.subtotal, 0);

    return (
      <div className="mb-6">
        <div className="flex justify-between items-center bg-gray-100 px-4 py-2 rounded-t-lg border border-gray-200">
          <h3 className="font-semibold text-gray-800">{title}</h3>
          <span className="font-mono font-medium text-gray-700">${categorySubtotal.toLocaleString()}</span>
        </div>
        <div className="border-x border-b border-gray-200 rounded-b-lg overflow-hidden">
          {items.length === 0 ? (
            <div className="p-4 text-center text-sm text-gray-500 bg-white">No hay recursos en esta categoría.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-2 w-1/3">Recurso (Snapshot)</th>
                  <th className="px-4 py-2 text-center">Unidad</th>
                  <th className="px-4 py-2 text-right">Rendimiento</th>
                  <th className="px-4 py-2 text-right">Ajuste (%)</th>
                  <th className="px-4 py-2 text-right">P. Unitario</th>
                  <th className="px-4 py-2 text-right">Subtotal</th>
                  <th className="px-4 py-2 text-center w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {items.map(detail => (
                  <tr key={detail.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-2">
                      <p className="font-medium text-gray-900">{detail.recurso.descripcion}</p>
                      <p className="text-xs text-gray-400 font-mono">{detail.recurso.codigo}</p>
                    </td>
                    <td className="px-4 py-2 text-center text-gray-500">{detail.recurso.unidad}</td>
                    <td className="px-4 py-2 text-right">
                      <input 
                        type="number"
                        min="0"
                        step="0.0001"
                        value={detail.rendimiento}
                        onChange={(e) => handleUpdateDetail(detail.id, "rendimiento", Number(e.target.value))}
                        className="w-24 text-right px-2 py-1 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input 
                        type="number"
                        min="0"
                        step="1"
                        value={Math.round((detail.factorAjuste - 1) * 100)}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          const decimalFactor = 1 + (val / 100);
                          handleUpdateDetail(detail.id, "factorAjuste", decimalFactor);
                        }}
                        className="w-16 text-right px-2 py-1 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="px-4 py-2 text-right text-gray-600">${detail.recurso.precioSnapshot.toLocaleString()}</td>
                    <td className="px-4 py-2 text-right font-medium text-gray-900">${detail.subtotal.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center">
                      <button onClick={() => handleDeleteDetail(detail.id)} className="text-gray-400 hover:text-red-500 p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      
      {/* HEADER */}
      <div className="bg-white p-6 border-b border-gray-200 shrink-0 shadow-sm z-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="col-span-2 md:col-span-1">
            <label className="block text-xs font-medium text-gray-500 mb-1">Descripción de la Partida</label>
            <input 
              type="text"
              value={apu.descripcion}
              onChange={(e) => handleUpdateHeader("descripcion", e.target.value)}
              className="w-full font-medium text-gray-900 bg-transparent border-b border-dashed border-gray-300 focus:border-indigo-500 focus:outline-none py-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Unidad</label>
            <input 
              type="text"
              value={apu.unidad}
              onChange={(e) => handleUpdateHeader("unidad", e.target.value)}
              className="w-full text-gray-900 bg-transparent border-b border-dashed border-gray-300 focus:border-indigo-500 focus:outline-none py-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1" title="Para Carta Gantt">Rendimiento (Cant/Día)</label>
            <input 
              type="number"
              min="0"
              step="0.01"
              value={apu.rendimientoDiario}
              onChange={(e) => handleUpdateHeader("rendimientoDiario", Number(e.target.value))}
              className="w-full text-gray-900 bg-transparent border-b border-dashed border-gray-300 focus:border-indigo-500 focus:outline-none py-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1" title="Aplica sobre MO">Leyes Sociales (%)</label>
            <input 
              type="number"
              min="0"
              step="1"
              value={Math.round(apu.leyesSocialesPct * 100)}
              onChange={(e) => handleUpdateHeader("leyesSocialesPct", Number(e.target.value) / 100)}
              className="w-full text-gray-900 bg-transparent border-b border-dashed border-gray-300 focus:border-indigo-500 focus:outline-none py-1"
            />
          </div>
        </div>

        <div className="flex justify-between items-center mt-6">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="text-sm bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Inyectar Recurso desde Catálogo
          </button>
          
          <div className="flex items-center gap-3">
            <div className="text-xs text-gray-500 flex items-center gap-1.5 min-w-[140px] justify-end">
              {savingState === "SAVING" && <span className="animate-pulse">Guardando...</span>}
              {savingState === "SAVED" && (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  <span className="text-green-600">Guardado {lastSavedTime}</span>
                </>
              )}
              {savingState === "ERROR" && (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-red-600">Error al guardar</span>
                </>
              )}
            </div>
            <button 
              onClick={() => saveApu(apu)}
              className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
            >
              <Save className="w-4 h-4" />
              Forzar Guardado
            </button>
          </div>
        </div>
      </div>

      {/* CANVAS BODY */}
      <div className="flex-1 overflow-y-auto p-6 bg-white">
        <div className="max-w-6xl mx-auto">
          {renderCategory("Materiales", "MATERIAL")}
          {renderCategory("Mano de Obra", "MANO_OBRA")}
          {renderCategory("Equipos y Herramientas", "EQUIPO")}
          {renderCategory("Subcontratos", "SUBCONTRATO")}
        </div>
      </div>

      {/* FOOTER */}
      <div className="bg-gray-900 text-white p-4 shrink-0 flex justify-between items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-20">
        <div>
          <p className="text-gray-400 text-xs uppercase tracking-wider font-semibold">Resumen de Costo Directo</p>
          <p className="text-sm text-gray-300 mt-1">Leyes Sociales aplicadas: {Math.round(apu.leyesSocialesPct * 100)}% sobre Mano de Obra</p>
        </div>
        <div className="text-right">
          <p className="text-gray-400 text-xs uppercase tracking-wider font-semibold">Total Partida</p>
          <p className="text-3xl font-bold font-mono tracking-tight text-emerald-400">
            ${apu.costoDirecto.toLocaleString()}
          </p>
        </div>
      </div>

      <ResourcePickerModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelect={handleAddResource}
      />
    </div>
  );
}
