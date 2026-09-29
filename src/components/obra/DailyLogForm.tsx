"use client";

import React, { useState } from "react";
import { 
  CloudSun, 
  Sun, 
  CloudRain, 
  Users, 
  HardHat, 
  FileText, 
  Camera,
  Check
} from "lucide-react";
import { cn } from "@/lib/utils";

interface RDOFormData {
  clima: "SOLEADO" | "NUBLADO" | "LLUVIA" | "";
  temperatura: string;
  dotacionDirecta: string;
  dotacionIndirecta: string;
  dotacionSubcontrato: string;
  avance: string;
  novedades: string;
}

export function DailyLogForm() {
  const [formData, setFormData] = useState<RDOFormData>({
    clima: "",
    temperatura: "",
    dotacionDirecta: "",
    dotacionIndirecta: "",
    dotacionSubcontrato: "",
    avance: "",
    novedades: "",
  });

  const [step, setStep] = useState(1);

  const handleNext = () => setStep((s) => Math.min(3, s + 1));
  const handlePrev = () => setStep((s) => Math.max(1, s - 1));

  return (
    <div className="w-full max-w-lg mx-auto bg-white border border-[var(--text-primary)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      {/* Header */}
      <div className="bg-[var(--text-primary)] text-white p-4 flex items-center justify-between">
        <div>
          <h2 className="font-mono font-black text-xl uppercase tracking-tighter">Libro de Obra</h2>
          <p className="font-mono text-[10px] text-zinc-300 tracking-widest uppercase">
            {new Date().toLocaleDateString("es-CL", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center justify-center w-8 h-8 rounded-full border-2 border-white font-mono font-bold text-xs">
          {step}/3
        </div>
      </div>

      <div className="p-6 space-y-8">
        
        {/* Step 1: Clima */}
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
            <div>
              <label className="block font-mono text-xs font-bold uppercase tracking-widest mb-4 border-b-2 border-black pb-2">
                1. Condiciones Climáticas
              </label>
              
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "SOLEADO", icon: Sun, label: "Soleado" },
                  { id: "NUBLADO", icon: CloudSun, label: "Nublado" },
                  { id: "LLUVIA", icon: CloudRain, label: "Lluvia" },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setFormData({ ...formData, clima: c.id as any })}
                    className={cn(
                      "flex flex-col items-center justify-center p-4 border transition-colors",
                      formData.clima === c.id 
                        ? "bg-[var(--text-primary)] text-white border-[var(--text-primary)]" 
                        : "bg-white text-[var(--text-primary)] border-[var(--text-primary)] hover:bg-zinc-100"
                    )}
                  >
                    <c.icon size={24} className="mb-2" />
                    <span className="font-mono text-[10px] font-bold uppercase">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-widest mb-2 text-zinc-500">
                Temperatura Aprox (°C)
              </label>
              <input 
                type="number" 
                value={formData.temperatura}
                onChange={(e) => setFormData({...formData, temperatura: e.target.value})}
                placeholder="Ej: 22"
                className="w-full bg-zinc-50 border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-black"
              />
            </div>
          </div>
        )}

        {/* Step 2: Dotación */}
        {step === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
            <div>
              <label className="block font-mono text-xs font-bold uppercase tracking-widest mb-4 border-b-2 border-black pb-2">
                2. Dotación (Asistencia)
              </label>
              
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-zinc-100 border border-black flex items-center justify-center shrink-0">
                    <HardHat size={20} />
                  </div>
                  <div className="flex-1">
                    <label className="block font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Personal Directo</label>
                    <input 
                      type="number"
                      value={formData.dotacionDirecta}
                      onChange={(e) => setFormData({...formData, dotacionDirecta: e.target.value})}
                      placeholder="Nº Trabajadores"
                      className="w-full bg-zinc-50 border border-[var(--text-primary)] p-2 font-mono text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-zinc-100 border border-black flex items-center justify-center shrink-0">
                    <Users size={20} />
                  </div>
                  <div className="flex-1">
                    <label className="block font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Subcontratos</label>
                    <input 
                      type="number"
                      value={formData.dotacionSubcontrato}
                      onChange={(e) => setFormData({...formData, dotacionSubcontrato: e.target.value})}
                      placeholder="Nº Trabajadores"
                      className="w-full bg-zinc-50 border border-[var(--text-primary)] p-2 font-mono text-sm focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Novedades */}
        {step === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
            <div>
              <label className="block font-mono text-xs font-bold uppercase tracking-widest mb-4 border-b-2 border-black pb-2">
                3. Resumen y Novedades
              </label>
              
              <div className="space-y-4">
                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Avance del día</label>
                  <textarea 
                    rows={3}
                    value={formData.avance}
                    onChange={(e) => setFormData({...formData, avance: e.target.value})}
                    placeholder="Describe las partidas ejecutadas hoy..."
                    className="w-full bg-zinc-50 border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Observaciones (OGUC)</label>
                  <textarea 
                    rows={3}
                    value={formData.novedades}
                    onChange={(e) => setFormData({...formData, novedades: e.target.value})}
                    placeholder="Instrucciones ITO, paralizaciones, etc..."
                    className="w-full bg-zinc-50 border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none resize-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center gap-3 pt-4 border-t border-zinc-200">
          {step > 1 && (
            <button 
              onClick={handlePrev}
              className="px-6 py-3 border border-[var(--text-primary)] bg-white font-mono font-bold uppercase text-xs hover:bg-zinc-100 transition-colors"
            >
              Atrás
            </button>
          )}
          
          {step < 3 ? (
            <button 
              onClick={handleNext}
              className="flex-1 px-6 py-3 bg-[var(--text-primary)] text-white font-mono font-bold uppercase text-xs hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
            >
              Siguiente <Check size={16} />
            </button>
          ) : (
            <button 
              onClick={() => alert("Reporte guardado exitosamente.")}
              className="flex-1 px-6 py-3 bg-[#F97316] text-white font-mono font-bold uppercase text-xs hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 border border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              Firmar y Guardar <FileText size={16} />
            </button>
          )}
        </div>
        
      </div>
    </div>
  );
}
