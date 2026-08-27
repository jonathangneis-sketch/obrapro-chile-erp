"use client";

import React, { useState } from "react";
import { 
  ClipboardCheck, Clock, CloudRain, Sun, Cloud, AlertTriangle, 
  Plus, CheckCircle2, Send, Save, HardHat, Camera, Calendar, User
} from "lucide-react";

// MOCK DE TAREAS ACTIVAS DEL GANTT
const TAREAS_ACTIVAS = [
  { id: "A", nombre: "Canalización Tableros", total: 100, unidad: "ml", avanceHistorico: 40 },
  { id: "B", nombre: "Cableado General", total: 200, unidad: "ml", avanceHistorico: 0 },
  { id: "C", nombre: "Instalación de 50 Medidores", total: 50, unidad: "un", avanceHistorico: 10 },
];

export default function ParteDiarioMobilePage() {
  const [clima, setClima] = useState<"Soleado" | "Nublado" | "Lluvia" | null>(null);
  type Avance = { tareaId: string; cantidadHoy: number; hh: number };
  const [avances, setAvances] = useState<Avance[]>([]);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);

  // Handlers para UI Táctil
  const handleAumentar = (tareaId: string, step: number = 1) => {
    setAvances((prev: Avance[]) => {
      const idx = prev.findIndex((a: Avance) => a.tareaId === tareaId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx].cantidadHoy += step;
        return next;
      }
      return [...prev, { tareaId, cantidadHoy: step, hh: 0 }];
    });
  };

  const getAvance = (tareaId: string) => avances.find(a => a.tareaId === tareaId)?.cantidadHoy || 0;

  const handleEnviar = () => {
    alert("¡Parte Diario Enviado a Oficina Técnica!\nEl Motor de Gantt calculará el % y pintará las tareas de verde.");
    setAvances([]);
    setActiveStep(1);
  };

  return (
    <div className="min-h-[100dvh] bg-zinc-100 dark:bg-black font-sans pb-20">
      
      {/* HEADER MOBILE-FIRST */}
      <div className="bg-emerald-600 dark:bg-emerald-900 px-6 py-8 rounded-b-3xl shadow-lg sticky top-0 z-20">
        <div className="flex justify-between items-start text-white mb-6">
          <div>
            <p className="text-emerald-100 font-bold text-sm uppercase tracking-widest mb-1 flex items-center gap-2">
              <Calendar size={14}/> {new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'short' })}
            </p>
            <h1 className="text-3xl font-black tracking-tight">Parte Diario</h1>
          </div>
          <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md border border-white/30">
            <HardHat size={24} className="text-white" />
          </div>
        </div>
        
        <div className="flex items-center gap-3 bg-black/20 p-3 rounded-2xl backdrop-blur-sm border border-white/10">
          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-400">RC</div>
          <div className="text-white text-sm">
            <p className="font-bold leading-none">Raúl Contardo</p>
            <p className="text-emerald-200 text-xs">Jefe de Obra • Edificio Los Leones</p>
          </div>
        </div>
      </div>

      {/* TABS DE PROGRESO */}
      <div className="flex justify-center -mt-5 relative z-30 px-6">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl flex p-1 border border-zinc-200 dark:border-zinc-800 w-full max-w-md">
          {[1, 2, 3].map((step) => (
            <button
              key={step}
              onClick={() => setActiveStep(step as 1|2|3)}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                activeStep === step 
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black shadow-sm" 
                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {step === 1 ? "1. Clima" : step === 2 ? "2. Producción" : "3. Cierre"}
            </button>
          ))}
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div className="p-6 max-w-md mx-auto space-y-6 mt-4">

        {/* STEP 1: CONDICIONES */}
        {activeStep === 1 && (
          <div className="space-y-6 animate-in slide-in-from-right-4">
            <div>
              <h2 className="text-lg font-black text-zinc-900 dark:text-white mb-4">¿Cómo estuvo el clima hoy?</h2>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "Soleado", icon: Sun, color: "text-amber-500" },
                  { id: "Nublado", icon: Cloud, color: "text-zinc-500" },
                  { id: "Lluvia", icon: CloudRain, color: "text-blue-500" },
                ].map((c) => (
                  <button 
                    key={c.id} 
                    onClick={() => setClima(c.id as any)}
                    className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all ${
                      clima === c.id 
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20" 
                        : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300"
                    }`}
                  >
                    <c.icon size={32} className={`mb-2 ${c.color}`} />
                    <span className={`text-xs font-bold ${clima === c.id ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-600 dark:text-zinc-400"}`}>
                      {c.id}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            
            <button onClick={() => setActiveStep(2)} className="w-full py-4 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-2xl font-black shadow-lg">
              Continuar a Producción
            </button>
          </div>
        )}

        {/* STEP 2: AVANCE DE TAREAS */}
        {activeStep === 2 && (
          <div className="space-y-4 animate-in slide-in-from-right-4">
            <h2 className="text-lg font-black text-zinc-900 dark:text-white mb-2">Reporte de Avances</h2>
            <p className="text-sm text-zinc-500 mb-4">Estas son las tareas que el Gantt tiene programadas para hoy.</p>
            
            {TAREAS_ACTIVAS.map((tarea) => {
              const ejecutadoHoy = getAvance(tarea.id);
              return (
                <div key={tarea.id} className="bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-800">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className="text-[10px] font-black bg-zinc-100 dark:bg-zinc-800 text-zinc-500 px-2 py-1 rounded">
                        PARTIDA {tarea.id}
                      </span>
                      <h3 className="font-bold text-zinc-900 dark:text-white leading-tight mt-2 text-lg pr-4">{tarea.nombre}</h3>
                    </div>
                  </div>
                  
                  {/* BARRA DE PROGRESO HISTÓRICO */}
                  <div className="mb-6">
                    <div className="flex justify-between text-xs font-bold text-zinc-500 mb-2">
                      <span>Acumulado: {tarea.avanceHistorico}%</span>
                      <span>Total: {tarea.total} {tarea.unidad}</span>
                    </div>
                    <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden flex">
                      <div className="h-full bg-zinc-400" style={{ width: `${tarea.avanceHistorico}%` }} />
                      <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${(ejecutadoHoy / tarea.total) * 100}%` }} />
                    </div>
                  </div>

                  {/* CONTROLADOR DE CANTIDAD (TÁCTIL) */}
                  <div className="bg-zinc-50 dark:bg-[#050505] rounded-2xl p-4 flex items-center justify-between border border-zinc-100 dark:border-zinc-800/50">
                    <div>
                      <p className="text-xs font-bold text-zinc-500 uppercase">Ejecutado Hoy</p>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black text-emerald-600 dark:text-emerald-500">{ejecutadoHoy}</span>
                        <span className="text-sm font-bold text-zinc-400">{tarea.unidad}</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <button onClick={() => handleAumentar(tarea.id, 1)} className="w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-xl font-bold hover:bg-zinc-50 active:scale-95 transition-all">
                        +1
                      </button>
                      <button onClick={() => handleAumentar(tarea.id, 5)} className="w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-lg font-bold hover:bg-zinc-50 active:scale-95 transition-all">
                        +5
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <button onClick={() => setActiveStep(3)} className="w-full py-4 mt-6 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-2xl font-black shadow-lg">
              Revisar y Firmar
            </button>
          </div>
        )}

        {/* STEP 3: FIRMA Y ENVÍO */}
        {activeStep === 3 && (
          <div className="space-y-6 animate-in slide-in-from-right-4">
            <h2 className="text-lg font-black text-zinc-900 dark:text-white mb-2">Resumen del Día</h2>
            
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 rounded-3xl p-6">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/50 rounded-full flex items-center justify-center">
                  <CheckCircle2 size={32} className="text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>
              <h3 className="text-center font-bold text-emerald-900 dark:text-emerald-400 mb-6">Listo para Oficina Técnica</h3>
              
              <ul className="space-y-3 mb-6">
                {avances.filter(a => a.cantidadHoy > 0).map(a => {
                  const t = TAREAS_ACTIVAS.find(x => x.id === a.tareaId);
                  return (
                    <li key={a.tareaId} className="flex justify-between items-center text-sm">
                      <span className="text-emerald-800 dark:text-emerald-300 font-medium">{t?.nombre}</span>
                      <span className="font-black bg-white dark:bg-black px-2 py-1 rounded text-emerald-700 dark:text-emerald-400">
                        +{a.cantidadHoy} {t?.unidad}
                      </span>
                    </li>
                  );
                })}
                {avances.filter(a => a.cantidadHoy > 0).length === 0 && (
                  <li className="text-center text-emerald-600/50 text-sm italic">No hay avances reportados.</li>
                )}
              </ul>
              
              <div className="space-y-4">
                <button className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-emerald-300 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-500 font-bold hover:bg-emerald-100/50 transition-colors">
                  <Camera size={18} /> Adjuntar Fotografía Real
                </button>
                <button onClick={handleEnviar} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-black shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition-transform active:scale-95">
                  <Send size={18} /> FIRMAR Y ENVIAR AL ERP
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
