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
          <h2 className="text-2xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-3">
            <ShoppingCart className="text-[var(--status-info)]" />
            Centro de Abastecimiento de Obra
          </h2>
          <p className="text-[var(--text-muted)] mt-1">
            Gestión de compras con límite estricto según la línea base cubicada.
          </p>
        </div>
        <button
          className="flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl text-sm font-bold shadow-[0_0_20px_rgba(37,99,235,0.2)] hover:brightness-110 transition-all"
          onClick={() => alert("Módulo en desarrollo: Crear OC basada en Requerimientos")}
        >
          <Plus size={16} /> Nueva Solicitud de Compra
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LÍNEA BASE (CUBICACIÓN) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 p-4 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)] text-[var(--status-info)]">
            <CheckCircle size={18} />
            <span className="text-sm font-medium">Línea base conectada exitosamente con el motor de Cubicaciones.</span>
          </div>

          <div className="bg-[var(--text-primary)] rounded-2xl border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] bg-[color-mix(in_srgb,var(--bg-surface)_2%,transparent)]">
              <h3 className="text-sm font-bold text-[var(--bg-surface)] uppercase tracking-wider flex items-center gap-2">
                <Box size={16} className="text-[var(--text-muted)]" />
                Requerimientos Oficiales (BOM)
              </h3>
            </div>
            
            <div className="p-0">
              {isLoading ? (
                <div className="p-12 text-center text-[var(--text-muted)]">Cargando línea base...</div>
              ) : !cubicacion || cubicacion.insumosTotales.length === 0 ? (
                <div className="p-12 text-center text-[var(--text-muted)] flex flex-col items-center">
                  <AlertTriangle size={32} className="mb-3 opacity-50" />
                  No hay requerimientos en la línea base.
                  <span className="text-xs mt-1 block">Debes realizar y guardar una Cubicación primero.</span>
                </div>
              ) : (
                <div className="divide-y divide-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] max-h-[500px] overflow-y-auto">
                  {cubicacion.insumosTotales.map((ins, i) => (
                    <div key={i} className="p-4 flex items-center justify-between hover:bg-[color-mix(in_srgb,var(--bg-surface)_2%,transparent)] transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-[var(--text-primary)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)]">
                          <Box size={16} />
                        </div>
                        <div>
                          <p className="font-bold text-[var(--bg-surface)] text-sm">{ins.material}</p>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">Unidad de medida: {ins.unidad}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-lg font-bold text-[var(--bg-surface)] tracking-tight">
                          {ins.cantidad.toLocaleString('es-CL')} <span className="text-xs text-[var(--text-muted)] font-sans">{ins.unidad}</span>
                        </div>
                        <div className="text-[10px] uppercase font-bold tracking-widest text-[var(--status-success)] mt-1">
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
          <div className="bg-[var(--text-primary)] rounded-2xl border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] p-5 shadow-xl">
            <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">
              Estado de Compras
            </h3>
            
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[color-mix(in_srgb,var(--bg-surface)_2%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
                  <Clock className="text-[var(--status-warning)]" size={16} /> En Aprobación
                </div>
                <div className="font-mono font-bold text-[var(--bg-surface)]">0</div>
              </div>
              <div className="p-4 rounded-xl bg-[color-mix(in_srgb,var(--bg-surface)_2%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
                  <ShoppingCart className="text-[var(--status-info)]" size={16} /> Órdenes Emitidas
                </div>
                <div className="font-mono font-bold text-[var(--bg-surface)]">0</div>
              </div>
              <div className="p-4 rounded-xl bg-[color-mix(in_srgb,var(--bg-surface)_2%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
                  <CheckCircle className="text-[var(--status-success)]" size={16} /> Recepcionadas
                </div>
                <div className="font-mono font-bold text-[var(--bg-surface)]">0</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
