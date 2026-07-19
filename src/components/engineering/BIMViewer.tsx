"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Layers, Box, Info, ShieldCheck, AlertCircle, Cpu } from "lucide-react";
import { BIMEntity } from "@/types/bim";

interface BIMViewerProps {
  entities: BIMEntity[];
}

export const BIMViewer: React.FC<BIMViewerProps> = ({ entities }) => {
  const [selectedEntity, setSelectedEntity] = useState<BIMEntity | null>(null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[600px]">
      {/* 3D Scene Simulation / List */}
      <div className="lg:col-span-2 bg-carbon-grey rounded-3xl border border-white/5 p-6 relative overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-white font-black flex items-center gap-3">
            <Box size={20} className="text-electric-blue" />
            Explorador de Entidades IFC
          </h3>
          <span className="text-[10px] font-data text-[var(--text-secondary)] uppercase tracking-widest bg-[var(--bg-surface)]/5 px-3 py-1.5 rounded-lg border border-white/5">
            {entities.length} Elementos Cargados
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
          {entities.map((entity) => (
            <motion.div
              key={entity.uuid}
              whileHover={{ x: 4, backgroundColor: "rgba(255,255,255,0.02)" }}
              onClick={() => setSelectedEntity(entity)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                selectedEntity?.uuid === entity.uuid
                  ? "bg-electric-blue/10 border-electric-blue/40"
                  : "bg-transparent border-white/5"
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`p-2 rounded-lg ${selectedEntity?.uuid === entity.uuid ? "bg-electric-blue text-[var(--text-primary)]" : "bg-carbon-grey-light text-[var(--text-muted)]"}`}
                >
                  <Layers size={16} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    {entity.nombre}
                  </p>
                  <p className="text-[10px] font-data text-[var(--text-secondary)] uppercase tracking-widest">
                    {entity.ifcTag}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[9px] font-bold px-2 py-1 bg-carbon-grey-light rounded text-[var(--text-muted)] border border-white/5">
                  {entity.ndi}
                </span>
                {entity.tdi.K?.cumpleNorma ? (
                  <ShieldCheck size={14} className="text-green-500" />
                ) : (
                  <AlertCircle size={14} className="text-amber" />
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Simulation Overlay */}
        <div className="absolute inset-0 pointer-events-none border-[20px] border-transparent opacity-20 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.8)_100%)]" />
      </div>

      {/* Inspector Panel */}
      <div className="bg-carbon-grey-light rounded-3xl border border-white/5 p-8 flex flex-col">
        {selectedEntity ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col h-full"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-electric-blue/10 rounded-xl text-electric-blue">
                <Cpu size={24} />
              </div>
              <div>
                <h4 className="text-white font-black tracking-tight">
                  Inspector IA
                </h4>
                <p className="text-[10px] font-data text-[var(--text-secondary)] uppercase tracking-widest">
                  Análisis TDI en Tiempo Real
                </p>
              </div>
            </div>

            <div className="space-y-6 flex-1 overflow-y-auto pr-2 custom-scrollbar">
              <section>
                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-3">
                  Información General (TDI_A)
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-carbon-grey p-3 rounded-xl border border-white/5">
                    <p className="text-[9px] text-[var(--text-secondary)] uppercase mb-1">
                      Tipología
                    </p>
                    <p className="text-xs text-white font-bold">
                      {selectedEntity.tdi.A.tipologia}
                    </p>
                  </div>
                  <div className="bg-carbon-grey p-3 rounded-xl border border-white/5">
                    <p className="text-[9px] text-[var(--text-secondary)] uppercase mb-1">
                      Función
                    </p>
                    <p className="text-xs text-white font-bold">
                      {selectedEntity.tdi.A.funcion}
                    </p>
                  </div>
                </div>
              </section>

              <section>
                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-3">
                  Propiedades Físicas (TDI_B)
                </p>
                <div className="bg-carbon-grey p-4 rounded-xl border border-white/5 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[10px] text-[var(--text-secondary)]">Área</span>
                    <span className="text-[10px] text-white font-data">
                      {selectedEntity.tdi.B?.area || 0} m²
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[10px] text-[var(--text-secondary)]">Volumen</span>
                    <span className="text-[10px] text-white font-data">
                      {selectedEntity.tdi.B?.volumen || 0} m³
                    </span>
                  </div>
                </div>
              </section>

              <section>
                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-3">
                  Cumplimiento Normativo (TDI_K)
                </p>
                <div
                  className={`p-4 rounded-xl border flex items-center gap-4 ${selectedEntity.tdi.K?.cumpleNorma ? "bg-green-500/10 border-green-500/20 text-green-400" : "bg-amber/10 border-amber/20 text-amber"}`}
                >
                  {selectedEntity.tdi.K?.cumpleNorma ? (
                    <ShieldCheck size={20} />
                  ) : (
                    <AlertCircle size={20} />
                  )}
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest">
                      {selectedEntity.tdi.K?.cumpleNorma
                        ? "CUMPLE NORMATIVA"
                        : "REVISIÓN REQUERIDA"}
                    </p>
                    <p className="text-[9px] font-data opacity-70">
                      Validado vs OGUC Título 4
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <button className="mt-8 w-full bg-electric-blue text-[var(--text-primary)] py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-[0_8px_25px_-8px_rgba(14,165,233,0.5)]">
              Ejecutar Auditoría Profunda
            </button>
          </motion.div>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 text-center opacity-30">
            <Info size={48} className="mb-4" />
            <p className="text-sm font-bold text-white uppercase tracking-widest">
              Seleccione una entidad para inspeccionar
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
