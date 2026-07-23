"use client";

import React from 'react';
import { useElectricoStore } from '../lib/store';
import { PhaseShell } from '../ui/PhaseShell';
import { canAccessPhase } from '../lib/validation';
import { getCompletedPhases } from '../lib/validation';

export function Fase0_Portada() {
  const state = useElectricoStore();
  const updatePortada = useElectricoStore(s => s.updatePortada);
  const setCurrentPhase = useElectricoStore(s => s.setCurrentPhase);

  const completed = getCompletedPhases(state);
  const nextUnlocked = canAccessPhase(1, completed);

  return (
    <PhaseShell
      title="Portada del Proyecto"
      subtitle="Datos generales para la Declaración SEC"
      normaRef="Trámite SEC TE1"
      dataDependency={state.portada}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-zinc-300">Propietario / Razón Social</label>
            <input 
              type="text" 
              value={state.portada.propietario}
              onChange={(e) => updatePortada({ propietario: e.target.value })}
              className="w-full bg-[#111] border border-[#222] rounded-lg px-4 py-2.5 text-white outline-none focus:border-[#2D6BE4] transition-colors"
              placeholder="Ej: Inmobiliaria ObraPro S.A."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-zinc-300">Instalador / Profesional SEC</label>
            <input 
              type="text" 
              value={state.portada.profesional}
              onChange={(e) => updatePortada({ profesional: e.target.value })}
              className="w-full bg-[#111] border border-[#222] rounded-lg px-4 py-2.5 text-white outline-none focus:border-[#2D6BE4] transition-colors"
              placeholder="Ej: Juan Pérez"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-zinc-300">RUT Profesional</label>
            <input 
              type="text" 
              value={state.portada.rutProfesional}
              onChange={(e) => updatePortada({ rutProfesional: e.target.value })}
              className="w-full bg-[#111] border border-[#222] rounded-lg px-4 py-2.5 text-white outline-none focus:border-[#2D6BE4] transition-colors"
              placeholder="Ej: 12.345.678-9"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-zinc-300">Tipo de Instalación</label>
            <select 
              value={state.portada.tipoInstalacion}
              onChange={(e) => updatePortada({ tipoInstalacion: e.target.value })}
              className="w-full bg-[#111] border border-[#222] rounded-lg px-4 py-2.5 text-white outline-none focus:border-[#2D6BE4] transition-colors appearance-none"
            >
              <option value="Nueva">Instalación Nueva</option>
              <option value="Ampliación">Ampliación</option>
              <option value="Modificación">Modificación</option>
              <option value="Regularización">Regularización</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-[#1A1A1A] flex justify-end">
        <button
          disabled={!nextUnlocked}
          onClick={() => setCurrentPhase(1)}
          className="bg-[#2D6BE4] hover:bg-[#2357b9] disabled:bg-zinc-800 disabled:text-zinc-500 text-white px-6 py-2.5 rounded-lg font-medium transition-colors"
        >
          Siguiente: Parámetros →
        </button>
      </div>
    </PhaseShell>
  );
}
