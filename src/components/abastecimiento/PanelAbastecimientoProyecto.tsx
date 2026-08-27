"use client";

import React, { useEffect, useState } from "react";
import { 
  ShoppingCart, 
  Box, 
  CheckCircle, 
  Clock, 
  AlertTriangle,
  Plus
} from "lucide-react";
import { obtenerCubicacionesProyecto } from "@/lib/repositories/cubicacionRepo";
import { TotalCubicacion } from "@/lib/engines/cubicacionEngine";

export default function PanelAbastecimientoProyecto({ proyectoId }: { proyectoId: string }) {
  const [cubicacion, setCubicacion] = useState<TotalCubicacion | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const cubList = await obtenerCubicacionesProyecto(proyectoId);
        if (cubList && cubList.length > 0) {
          // Asumimos que cubList[0] es la cubicación oficial aprobada como línea base
          setCubicacion(cubList[0] as TotalCubicacion);
        }
      } catch (err) {
        console.error("Error al cargar la cubicación para abastecimiento:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [proyectoId]);

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <ShoppingCart className="text-blue-500" />
            Centro de Abastecimiento de Obra
          </h2>
          <p className="text-gray-400 mt-1">
            Gestión de compras con límite estricto según la línea base cubicada.
          </p>
        </div>
        <button
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold shadow-[0_0_20px_rgba(37,99,235,0.2)] hover:bg-blue-500 transition-all"
          onClick={() => alert("Módulo en desarrollo: Crear OC basada en Requerimientos")}
        >
          <Plus size={16} /> Nueva Solicitud de Compra
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LÍNEA BASE (CUBICACIÓN) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
            <CheckCircle size={18} />
            <span className="text-sm font-medium">Línea base conectada exitosamente con el motor de Cubicaciones.</span>
          </div>

          <div className="bg-[#111113] rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-white/5 bg-white/[0.02]">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Box size={16} className="text-gray-400" />
                Requerimientos Oficiales (BOM)
              </h3>
            </div>
            
            <div className="p-0">
              {isLoading ? (
                <div className="p-12 text-center text-gray-500">Cargando línea base...</div>
              ) : !cubicacion || cubicacion.insumosTotales.length === 0 ? (
                <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                  <AlertTriangle size={32} className="mb-3 opacity-50" />
                  No hay requerimientos en la línea base.
                  <span className="text-xs mt-1 block">Debes realizar y guardar una Cubicación primero.</span>
                </div>
              ) : (
                <div className="divide-y divide-white/5 max-h-[500px] overflow-y-auto">
                  {cubicacion.insumosTotales.map((ins, i) => (
                    <div key={i} className="p-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-gray-900 border border-gray-800 flex items-center justify-center text-gray-400">
                          <Box size={16} />
                        </div>
                        <div>
                          <p className="font-bold text-gray-200 text-sm">{ins.material}</p>
                          <p className="text-xs text-gray-500 mt-0.5">Unidad de medida: {ins.unidad}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-lg font-bold text-white tracking-tight">
                          {ins.cantidad.toLocaleString('es-CL')} <span className="text-xs text-gray-500 font-sans">{ins.unidad}</span>
                        </div>
                        <div className="text-[10px] uppercase font-bold tracking-widest text-emerald-500 mt-1">
                          Disponible Total
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* STATUS PANEL */}
        <div className="space-y-6">
          <div className="bg-[#111113] rounded-2xl border border-white/10 p-5 shadow-xl">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">
              Estado de Compras
            </h3>
            
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm text-gray-300">
                  <Clock className="text-amber-500" size={16} /> En Aprobación
                </div>
                <div className="font-mono font-bold text-white">0</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm text-gray-300">
                  <ShoppingCart className="text-blue-500" size={16} /> Órdenes Emitidas
                </div>
                <div className="font-mono font-bold text-white">0</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm text-gray-300">
                  <CheckCircle className="text-emerald-500" size={16} /> Recepcionadas
                </div>
                <div className="font-mono font-bold text-white">0</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
