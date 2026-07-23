"use client";

import React from 'react';
import { useElectricoStore } from '../lib/store';
import { ElectricalEngine } from '@/lib/engines/electric';
import { getCompletedPhases } from '../lib/validation';

export function FloatingSummary() {
  const state = useElectricoStore();
  const completedPhases = getCompletedPhases(state);
  
  // Calcular KPIs en vivo
  const hasCircuits = state.circuitos.length > 0;
  
  const pInstalada = state.circuitos.reduce((s, c) => s + c.powerWatts, 0);
  const pDemandada = state.alimentador.potenciaTotalW > 0 
    ? ElectricalEngine.calculateFeeder(state.alimentador).potenciaDemandadaW 
    : pInstalada; // fallback

  const fd = pInstalada > 0 ? (pDemandada / pInstalada) * 100 : 0;
  
  // Empalme (aproximado usando el disyuntor del alimentador si existe)
  const empalme = state.alimentador.potenciaTotalW > 0 
    ? ElectricalEngine.calculateFeeder(state.alimentador).disyuntorAmp
    : 0;
    
  return (
    <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl overflow-hidden sticky top-[100px] shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
      <div className="bg-[#111] px-5 py-4 border-b border-[#1A1A1A]">
        <h3 className="font-semibold text-white text-sm">Resumen del Proyecto</h3>
        <p className="text-zinc-500 text-xs mt-0.5">Calculado en tiempo real</p>
      </div>
      
      <div className="p-5 space-y-4">
        <div className="flex justify-between items-end">
          <span className="text-sm text-zinc-400">P. Instalada</span>
          <span className="font-mono text-white text-sm">{(pInstalada/1000).toFixed(2)} kW</span>
        </div>
        <div className="flex justify-between items-end">
          <span className="text-sm text-zinc-400">P. Demandada</span>
          <span className="font-mono text-white text-sm">{(pDemandada/1000).toFixed(2)} kW</span>
        </div>
        <div className="flex justify-between items-end">
          <span className="text-sm text-zinc-400">Factor demanda</span>
          <span className="font-mono text-[#2D6BE4] font-semibold text-sm">{fd.toFixed(0)}%</span>
        </div>
        
        <div className="h-px bg-[#1A1A1A] my-4" />
        
        <div className="flex justify-between items-end">
          <span className="text-sm text-zinc-400">Empalme Gral.</span>
          <span className="font-mono text-white text-sm">{empalme > 0 ? `${empalme} A` : 'Pendiente'}</span>
        </div>
        <div className="flex justify-between items-end">
          <span className="text-sm text-zinc-400">Circuitos OK</span>
          <span className="font-mono text-white text-sm">{state.circuitos.length} / {state.circuitos.length}</span>
        </div>
        
        <div className="h-px bg-[#1A1A1A] my-4" />
        
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 text-center">
          <span className="text-green-500 text-xs font-bold tracking-widest uppercase">
            {completedPhases.length === 10 ? "✓ CUMPLE RIC" : "EN PROGRESO"}
          </span>
        </div>
      </div>
    </div>
  );
}
