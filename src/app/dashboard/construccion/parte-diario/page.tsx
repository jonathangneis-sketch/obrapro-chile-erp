"use client";

import React, { useState } from "react";
import { CloudRain, Sun, Cloud, CheckCircle2, Send, HardHat, Camera } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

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
    <div className="mx-auto w-full max-w-7xl p-4 pb-20 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Construcción"
        icono={HardHat}
        titulo="Parte diario"
        descripcion={new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'short' })}
      >
        <div className="mt-3 flex items-center gap-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <div className="w-8 h-8 rounded-full bg-[var(--status-success)] text-[var(--bg-surface)] flex items-center justify-center font-mono font-bold text-xs shrink-0">RC</div>
          <div className="text-sm min-w-0 break-words">
            <p className="font-bold leading-none text-[var(--text-primary)]">Raúl Contardo</p>
            <p className="text-[var(--text-secondary)] text-xs">Jefe de Obra • Edificio Los Leones</p>
          </div>
        </div>
      </EncabezadoPagina>

      {/* TABS DE PROGRESO */}
      <div className="flex justify-center">
        <div className="bg-[var(--bg-surface)] flex p-1 border border-[var(--border-subtle)] w-full max-w-md">
          {[1, 2, 3].map((step) => (
            <button
              key={step}
              onClick={() => setActiveStep(step as 1|2|3)}
              className={`flex-1 py-2 text-xs font-bold transition-all ${
                activeStep === step 
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm" 
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-base)] "
              }`}
            >
              {step === 1 ? "1. Clima" : step === 2 ? "2. Producción" : "3. Cierre"}
            </button>
          ))}
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div className="max-w-md mx-auto space-y-6 mt-4">

        {/* STEP 1: CONDICIONES */}
        {activeStep === 1 && (
          <div className="space-y-6 animate-in slide-in-from-right-4">
            <div>
              <h2 className="text-lg font-black text-[var(--text-primary)] mb-4">¿Cómo estuvo el clima hoy?</h2>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "Soleado", icon: Sun, color: "text-[var(--status-warning)]" },
                  { id: "Nublado", icon: Cloud, color: "text-[var(--text-muted)]" },
                  { id: "Lluvia", icon: CloudRain, color: "text-[var(--status-info)]" },
                ].map((c) => (
                  <button 
                    key={c.id} 
                    onClick={() => setClima(c.id as any)}
                    className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all ${
                      clima === c.id 
                        ? "border-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] " 
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                    }`}
                  >
                    <c.icon size={32} className={`mb-2 ${c.color}`} aria-hidden />
                    <span className={`text-xs font-bold ${clima === c.id ? "text-[var(--status-success)] " : "text-[var(--text-secondary)] "}`}>
                      {c.id}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            
            <button onClick={() => setActiveStep(2)} className="w-full py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] rounded-2xl font-black shadow-lg">
              Continuar a Producción
            </button>
          </div>
        )}

        {/* STEP 2: AVANCE DE TAREAS */}
        {activeStep === 2 && (
          <div className="space-y-4 animate-in slide-in-from-right-4">
            <h2 className="text-lg font-black text-[var(--text-primary)] mb-2">Reporte de Avances</h2>
            <p className="text-sm text-[var(--text-muted)] mb-4">Estas son las tareas que el Gantt tiene programadas para hoy.</p>
            
            {TAREAS_ACTIVAS.map((tarea) => {
              const ejecutadoHoy = getAvance(tarea.id);
              return (
                <div key={tarea.id} className="bg-[var(--bg-surface)] rounded-3xl p-5 shadow-sm border border-[var(--border-subtle)]">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className="text-[10px] font-black bg-[var(--bg-base)] text-[var(--text-muted)] px-2 py-1 rounded">
                        PARTIDA {tarea.id}
                      </span>
                      <h3 className="font-bold text-[var(--text-primary)] leading-tight mt-2 text-lg pr-4">{tarea.nombre}</h3>
                    </div>
                  </div>
                  
                  {/* BARRA DE PROGRESO HISTÓRICO */}
                  <div className="mb-6">
                    <div className="flex justify-between text-xs font-bold text-[var(--text-muted)] mb-2">
                      <span>Acumulado: {tarea.avanceHistorico}%</span>
                      <span>Total: {tarea.total} {tarea.unidad}</span>
                    </div>
                    <div className="h-2 w-full bg-[var(--bg-base)] rounded-full overflow-hidden flex">
                      <div className="h-full bg-[var(--border-strong)]" style={{ width: `${tarea.avanceHistorico}%` }} />
                      <div className="h-full bg-[var(--status-success)] transition-all duration-300" style={{ width: `${(ejecutadoHoy / tarea.total) * 100}%` }} />
                    </div>
                  </div>

                  {/* CONTROLADOR DE CANTIDAD (TÁCTIL) */}
                  <div className="bg-[var(--bg-elevated)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-[var(--border-subtle)]">
                    <div>
                      <p className="text-xs font-bold text-[var(--text-muted)] uppercase">Ejecutado Hoy</p>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black text-[var(--status-success)]">{ejecutadoHoy}</span>
                        <span className="text-sm font-bold text-[var(--text-muted)]">{tarea.unidad}</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <button onClick={() => handleAumentar(tarea.id, 1)} className="w-12 h-12 bg-[var(--bg-surface)] rounded-xl shadow-sm border border-[var(--border-subtle)] flex items-center justify-center text-xl font-bold hover:bg-[var(--bg-elevated)] active:scale-95 transition-all">
                        +1
                      </button>
                      <button onClick={() => handleAumentar(tarea.id, 5)} className="w-12 h-12 bg-[var(--bg-surface)] rounded-xl shadow-sm border border-[var(--border-subtle)] flex items-center justify-center text-lg font-bold hover:bg-[var(--bg-elevated)] active:scale-95 transition-all">
                        +5
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <button onClick={() => setActiveStep(3)} className="w-full py-4 mt-6 bg-[var(--text-primary)] text-[var(--bg-surface)] rounded-2xl font-black shadow-lg">
              Revisar y Firmar
            </button>
          </div>
        )}

        {/* STEP 3: FIRMA Y ENVÍO */}
        {activeStep === 3 && (
          <div className="space-y-6 animate-in slide-in-from-right-4">
            <h2 className="text-lg font-black text-[var(--text-primary)] mb-2">Resumen del Día</h2>
            
            <div className="bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] rounded-3xl p-6">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] rounded-full flex items-center justify-center">
                  <CheckCircle2 size={32} className="text-[var(--status-success)]" />
                </div>
              </div>
              <h3 className="text-center font-bold text-[var(--status-success)] mb-6">Listo para Oficina Técnica</h3>
              
              <ul className="space-y-3 mb-6">
                {avances.filter(a => a.cantidadHoy > 0).map(a => {
                  const t = TAREAS_ACTIVAS.find(x => x.id === a.tareaId);
                  return (
                    <li key={a.tareaId} className="flex justify-between items-center gap-3 text-sm">
                      <span className="text-[var(--status-success)] font-medium min-w-0 break-words">{t?.nombre}</span>
                      <span className="font-black bg-[var(--bg-surface)] px-2 py-1 rounded text-[var(--status-success)]">
                        +{a.cantidadHoy} {t?.unidad}
                      </span>
                    </li>
                  );
                })}
                {avances.filter(a => a.cantidadHoy > 0).length === 0 && (
                  <li className="text-center text-[color-mix(in_srgb,var(--status-success)_50%,transparent)] text-sm">No hay avances reportados.</li>
                )}
              </ul>
              
              <div className="space-y-4">
                <button className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] rounded-xl text-[var(--status-success)] font-bold hover:bg-[color-mix(in_srgb,var(--status-success)_50%,transparent)] transition-colors">
                  <Camera size={18} aria-hidden /> Adjuntar Fotografía Real
                </button>
                <button onClick={handleEnviar} className="w-full bg-[var(--status-success)] hover:brightness-110 text-[var(--bg-surface)] py-4 rounded-xl font-black shadow-lg shadow-[color:color-mix(in_srgb,var(--status-success)_30%,transparent)] flex items-center justify-center gap-2 transition-transform active:scale-95">
                  <Send size={18} aria-hidden /> FIRMAR Y ENVIAR AL ERP
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
