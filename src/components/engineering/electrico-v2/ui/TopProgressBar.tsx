"use client";

import React from 'react';
import { useElectricoStore, PhaseId } from '../lib/store';
import { getCompletedPhases, canAccessPhase } from '../lib/validation';
import { Check, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

const PHASES = [
  { id: 0, title: 'Portada' },
  { id: 1, title: 'Parámetros' },
  { id: 2, title: 'Iluminación' },
  { id: 3, title: 'Tablero' },
  { id: 4, title: 'Cálculo' },
  { id: 5, title: 'Alimentador' },
  { id: 6, title: 'Verif. ΔV' },
  { id: 7, title: 'IP & BPC' },
  { id: 8, title: 'Unifilar' },
  { id: 9, title: 'Exportar' },
] as const;

export function TopProgressBar() {
  const currentPhase = useElectricoStore((s) => s.currentPhase);
  const setCurrentPhase = useElectricoStore((s) => s.setCurrentPhase);
  const state = useElectricoStore((s) => s);
  
  const completedPhases = getCompletedPhases(state);

  return (
    <div className="bg-[#050505] border-b border-[#1A1A1A] px-6 py-4 sticky top-0 z-50">
      <div className="max-w-[1600px] mx-auto flex items-center justify-between">
        <div className="flex flex-col">
          <h2 className="text-white font-semibold text-lg leading-tight">Instalación Eléctrica</h2>
          <span className="text-zinc-500 text-xs mt-0.5">ObraPro · RIC N°4 · NCh Elec. 4/2003</span>
        </div>
        
        <div className="flex items-center gap-2">
          {PHASES.map((phase) => {
            const isCompleted = completedPhases.includes(phase.id as PhaseId);
            const isCurrent = currentPhase === phase.id;
            const isLocked = !canAccessPhase(phase.id as PhaseId, completedPhases);
            
            return (
              <button
                key={phase.id}
                disabled={isLocked && !isCurrent}
                onClick={() => setCurrentPhase(phase.id as PhaseId)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
                  isCurrent
                    ? "bg-[#2D6BE4]/10 border-[#2D6BE4] text-[#2D6BE4]"
                    : isCompleted
                    ? "bg-green-500/10 border-green-500/30 text-green-500 hover:bg-green-500/20"
                    : isLocked
                    ? "bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed"
                    : "bg-[#111] border-[#222] text-zinc-400 hover:border-zinc-500"
                )}
              >
                {isCompleted && !isCurrent && <Check className="w-3.5 h-3.5" />}
                {isLocked && !isCompleted && !isCurrent && <Lock className="w-3 h-3 opacity-50" />}
                {!isCompleted && !isLocked && !isCurrent && <span>{phase.id}</span>}
                <span className={cn(isLocked && "opacity-60")}>{phase.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
