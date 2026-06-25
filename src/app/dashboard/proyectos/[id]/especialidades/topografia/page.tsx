"use client";

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mountain, Map, Calculator, ArrowRight, Save, Trash2, Crosshair, TrendingDown, TrendingUp, Shovel } from 'lucide-react';
import { PuntoTopografico } from '@/lib/domain/topografia/types';
import { TopografiaEngine } from '@/lib/engines/topografiaEngine';
import { EngineeringCard, TelemetryCard } from '@/components/kernel/BaseElements';
import { InputGroup, InputGroupText, InputGroupInput } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';

export default function TopografiaPage() {
  const [puntos, setPuntos] = useState<PuntoTopografico[]>([
    { id: '1', norte: 6300000, este: 350000, cota: 100, descripcion: 'Vértice 1' },
    { id: '2', norte: 6300050, este: 350000, cota: 102, descripcion: 'Vértice 2' },
    { id: '3', norte: 6300050, este: 350040, cota: 101, descripcion: 'Vértice 3' },
    { id: '4', norte: 6300000, este: 350060, cota: 99,  descripcion: 'Vértice 4' },
  ]);

  const [cotaRasante, setCotaRasante] = useState<number>(100.5);

  const area = useMemo(() => TopografiaEngine.calcularAreaSuperficie(puntos), [puntos]);
  const perimetro = useMemo(() => TopografiaEngine.calcularPerimetro(puntos), [puntos]);
  const mt = useMemo(() => TopografiaEngine.simularMovimientoTierras(puntos, area, cotaRasante), [puntos, area, cotaRasante]);

  // Cálculos para la vista de planta (CAD)
  const minNorte = Math.min(...puntos.map(p => p.norte));
  const maxNorte = Math.max(...puntos.map(p => p.norte));
  const minEste = Math.min(...puntos.map(p => p.este));
  const maxEste = Math.max(...puntos.map(p => p.este));
  
  const spanNorte = maxNorte - minNorte || 1;
  const spanEste = maxEste - minEste || 1;

  const handleAddPunto = () => {
    setPuntos([...puntos, {
      id: Math.random().toString(36).substr(2, 9),
      norte: minNorte - 10,
      este: minEste - 10,
      cota: 100,
      descripcion: `Nuevo Punto ${puntos.length + 1}`
    }]);
  };

  const handleUpdatePunto = (id: string, field: keyof PuntoTopografico, value: string | number) => {
    setPuntos(puntos.map(p => {
      if (p.id === id) {
        return { ...p, [field]: value };
      }
      return p;
    }));
  };

  const handleRemovePunto = (id: string) => {
    setPuntos(puntos.filter(p => p.id !== id));
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center gap-4 border-b border-white/10 pb-6">
        <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/50 flex items-center justify-center">
          <Mountain className="text-purple-400" size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Topografía & Movimiento de Tierras</h1>
          <p className="text-sm text-zinc-400">Levantamiento de coordenadas UTM, cálculo de áreas y volumetría</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KPI Panel */}
        <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
          <TelemetryCard label="Área Total (m²)" value={area.toFixed(2)} icon={Map} color="cyan" />
          <TelemetryCard label="Perímetro (m)" value={perimetro.toFixed(2)} icon={Calculator} color="navy" />
          <TelemetryCard label="Volumen Corte (m³)" value={mt.volumenCorteM3.toFixed(2)} icon={TrendingDown} color="orange" />
          <TelemetryCard label="Vol. Terraplén (m³)" value={mt.volumenTerraplenM3.toFixed(2)} icon={TrendingUp} color="navy" />
        </div>

        {/* Visor Plano Cartesiano */}
        <div className="lg:col-span-2 space-y-6">
          <EngineeringCard title="Planta Topográfica (Poligonal)" variant="navy">
            <div className="relative w-full aspect-video bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden flex items-center justify-center p-8">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
                {/* Ejes Grid ficticio */}
                <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5"/>
                </pattern>
                <rect width="100" height="100" fill="url(#grid)" />

                {puntos.length > 2 && (
                  <polygon 
                    points={puntos.map(p => {
                      const x = ((p.este - minEste) / spanEste) * 80 + 10; // 10 to 90 padding
                      const y = 100 - (((p.norte - minNorte) / spanNorte) * 80 + 10); // Invert Y
                      return `${x},${y}`;
                    }).join(' ')}
                    fill="rgba(168, 85, 247, 0.1)"
                    stroke="#a855f7"
                    strokeWidth="0.5"
                    strokeLinejoin="round"
                  />
                )}
                
                {puntos.map((p, i) => {
                  const x = ((p.este - minEste) / spanEste) * 80 + 10;
                  const y = 100 - (((p.norte - minNorte) / spanNorte) * 80 + 10);
                  return (
                    <g key={p.id}>
                      <circle cx={x} cy={y} r={1.5} fill="#fff" />
                      <text x={x + 2} y={y - 2} fontSize="3" fill="#a855f7" fontFamily="monospace">
                        P{i+1}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="absolute bottom-4 left-4 flex gap-2">
                <div className="text-[10px] text-zinc-500 font-mono flex items-center gap-1">
                  <Crosshair size={12} /> NORTE: {minNorte.toFixed(2)} - {maxNorte.toFixed(2)}
                </div>
                <div className="text-[10px] text-zinc-500 font-mono flex items-center gap-1">
                  <ArrowRight size={12} /> ESTE: {minEste.toFixed(2)} - {maxEste.toFixed(2)}
                </div>
              </div>
            </div>
          </EngineeringCard>

          {/* Engine Movimiento de Tierras */}
          <EngineeringCard title="Motor de Movimiento de Tierras" variant="orange">
             <div className="grid grid-cols-2 gap-6 items-center">
               <div className="space-y-4">
                 <div>
                   <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider mb-2 block">
                     Cota Rasante de Proyecto (m.s.n.m)
                   </label>
                   <InputGroup>
                     <InputGroupInput 
                       type="number" 
                       step="0.1"
                       value={cotaRasante}
                       onChange={(e) => setCotaRasante(parseFloat(e.target.value))}
                     />
                     <InputGroupText>m</InputGroupText>
                   </InputGroup>
                 </div>
                 
                 <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                   <div className="flex justify-between text-sm">
                     <span className="text-zinc-400">Terreno Natural Promedio:</span>
                     <span className="font-mono text-white">
                       {(puntos.reduce((acc, p) => acc + p.cota, 0) / (puntos.length || 1)).toFixed(2)} m
                     </span>
                   </div>
                   <div className="flex justify-between text-sm">
                     <span className="text-zinc-400">Esponjamiento:</span>
                     <span className="font-mono text-white">{mt.esponjamientoPct}%</span>
                   </div>
                 </div>
               </div>

               <div className="space-y-4">
                 <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30">
                   <h4 className="text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-2">Volumen a Transportar (Botadero)</h4>
                   <div className="text-3xl font-mono text-white">
                     {mt.volumenTransportarM3.toFixed(1)} <span className="text-sm text-purple-400">m³</span>
                   </div>
                   <p className="text-xs text-zinc-400 mt-2">Incluye factor de esponjamiento.</p>
                 </div>
               </div>
             </div>
          </EngineeringCard>
        </div>

        {/* Data Table */}
        <div className="lg:col-span-1 space-y-6">
          <EngineeringCard title="Registro de Vértices" variant="cyan">
            <div className="flex justify-end mb-4">
              <button onClick={handleAddPunto} className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition-colors">
                + Añadir Vértice
              </button>
            </div>
            
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence>
                {puntos.map((p, index) => (
                  <motion.div 
                    key={p.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-purple-400">Vértice {index + 1}</span>
                      <button onClick={() => handleRemovePunto(p.id)} className="text-zinc-500 hover:text-red-400 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[9px] font-bold text-zinc-500 uppercase">Norte</label>
                        <input 
                          type="number" 
                          value={p.norte}
                          onChange={(e) => handleUpdatePunto(p.id, 'norte', parseFloat(e.target.value))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs font-mono text-white outline-none focus:border-purple-500"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-zinc-500 uppercase">Este</label>
                        <input 
                          type="number" 
                          value={p.este}
                          onChange={(e) => handleUpdatePunto(p.id, 'este', parseFloat(e.target.value))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs font-mono text-white outline-none focus:border-purple-500"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[9px] font-bold text-zinc-500 uppercase">Cota (m)</label>
                        <input 
                          type="number" 
                          value={p.cota}
                          onChange={(e) => handleUpdatePunto(p.id, 'cota', parseFloat(e.target.value))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs font-mono text-white outline-none focus:border-purple-500"
                        />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </EngineeringCard>
        </div>
      </div>
    </div>
  );
}
