"use client";

import React, { useState, useMemo } from "react";
import { MotorGantt, Tarea } from "@/lib/engines/motor-gantt";
import { Clock, Play, AlertCircle } from "lucide-react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// ── 1. MOCK INICIAL (5 Tareas Eléctricas) ──────────────────────────────────
const MOCK_INICIAL: Tarea[] = [
  {
    id: "A",
    nombre: "Canalización Tableros",
    inicio: new Date("2026-09-01T00:00:00"),
    duracion: 2,
    dependencias: [],
    avance: 40, // 40% de avance físico desde Terreno
    cantidadTotal: 100, // 100 metros
  },
  {
    id: "B",
    nombre: "Cableado General",
    inicio: new Date("2026-09-01T00:00:00"),
    duracion: 4,
    dependencias: ["A"],
    avance: 15, // 15% avanzado
    cantidadTotal: 200, // 200 metros
  },
  {
    id: "C",
    nombre: "Instalación de 50 Medidores",
    inicio: new Date("2026-09-01T00:00:00"),
    duracion: 10,
    dependencias: ["B"],
    avance: 0,
    cantidadTotal: 50, // 50 unidades
  },
  {
    id: "D",
    nombre: "Certificación TE1",
    inicio: new Date("2026-09-01T00:00:00"),
    duracion: 2,
    dependencias: ["C"],
    avance: 0,
  },
  {
    id: "E",
    nombre: "Aseo y Entrega",
    inicio: new Date("2026-09-01T00:00:00"),
    duracion: 1,
    dependencias: ["A"], // En paralelo a B, C y D
    avance: 0,
  },
];

export default function GanttDemoPage() {
  const [tareas, setTareas] = useState<Tarea[]>(MOCK_INICIAL);

  // ── 2. ESTADO DERIVADO (El Cerebro Reactivo CPM) ─────────────────────────
  const tareasCalculadas = useMemo(() => {
    return MotorGantt.calcularFechas(tareas);
  }, [tareas]);

  // Variables para la grilla temporal (derecha)
  const fechaProyectoMin = useMemo(() => {
    if (tareasCalculadas.length === 0) return new Date();
    return new Date(Math.min(...tareasCalculadas.map(t => t.inicioTemprano.getTime())));
  }, [tareasCalculadas]);

  const fechaProyectoMax = useMemo(() => {
    if (tareasCalculadas.length === 0) return new Date();
    return new Date(Math.max(...tareasCalculadas.map(t => t.finTemprano.getTime())));
  }, [tareasCalculadas]);

  // Duración total en días del proyecto completo
  const duracionTotalDias = Math.ceil((fechaProyectoMax.getTime() - fechaProyectoMin.getTime()) / (1000 * 60 * 60 * 24));
  
  // Tamaño por cada día en la grilla visual
  const DAY_WIDTH = 40; // px

  // ── 3. HANDLERS PARA EL DATAGRID (Izquierda) ─────────────────────────────
  const actualizarTarea = (id: string, campo: string, valor: number) => {
    setTareas(prev => prev.map(t => {
      if (t.id === id) {
        const modificada = { ...t, [campo]: valor };
        // Si tiene cantidadTotal definida, calculamos la duración asumiendo que "valor" es el Rendimiento.
        // Simularemos que el campo "rendimiento" existe virtualmente: duracion = cantidadTotal / rendimiento
        // Como no tenemos rendimiento explícito en el mock, actualizamos la duración directamente o calculamos.
        
        if (campo === "duracion") {
           modificada.duracion = Math.max(1, valor);
        }
        
        return modificada;
      }
      return t;
    }));
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-zinc-50 dark:bg-zinc-950 overflow-hidden">
      
      {/* HEADER NAVBAR */}
      <div className="flex-none bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-4 py-3 flex justify-between items-center z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">
            <ChevronLeft size={20} />
          </Link>
          <div>
            <h1 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Clock size={16} className="text-blue-500"/> Laboratorio CPM (Gantt)
            </h1>
            <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500">
              Demo Ruta Crítica Interactiva
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Duración Total Obra</p>
            <p className="text-xl font-black text-blue-600 dark:text-blue-400 font-mono">
              {duracionTotalDias} <span className="text-sm font-bold text-zinc-400">días</span>
            </p>
          </div>
        </div>
      </div>

      {/* SPLIT SCREEN CONTAINER */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* PANEL IZQUIERDO: DATAGRID (35%) */}
        <div className="w-[35%] flex flex-col border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
          <div className="p-4 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Editor de Partidas</h2>
            <div className="flex gap-2">
              <span className="flex items-center gap-1 text-[10px] font-bold text-red-600 bg-red-50 px-2 py-1 rounded border border-red-200">
                <div className="w-2 h-2 rounded-full bg-red-500" /> Crítica
              </span>
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                <div className="w-2 h-2 rounded-full bg-emerald-500" /> Avance Real
              </span>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-sm text-left">
              <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900 shadow-sm z-10 text-[10px] uppercase font-bold text-zinc-500">
                <tr>
                  <th className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">Partida</th>
                  <th className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 text-center">Pred.</th>
                  <th className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 text-center">Duración (Días)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {tareasCalculadas.map((t) => (
                  <tr key={t.id} className={`hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors ${t.esRutaCritica ? 'bg-red-50/30 dark:bg-red-950/10' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full ${t.esRutaCritica ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                          {t.id}
                        </span>
                        <p className={`font-bold text-xs ${t.esRutaCritica ? 'text-red-900 dark:text-red-400' : 'text-zinc-900 dark:text-zinc-300'}`}>
                          {t.nombre}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-mono text-zinc-500">
                      {t.dependencias.join(", ") || "-"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <input 
                          type="number" 
                          min="1"
                          value={t.duracion}
                          onChange={(e) => actualizarTarea(t.id, "duracion", Number(e.target.value))}
                          className={`w-16 text-center font-mono text-xs px-2 py-1 rounded border outline-none transition-colors
                            ${t.esRutaCritica 
                              ? 'bg-red-50 border-red-200 text-red-900 focus:border-red-500 dark:bg-red-950/30 dark:border-red-900 dark:text-red-300' 
                              : 'bg-white border-zinc-200 text-zinc-900 focus:border-blue-500 dark:bg-zinc-900 dark:border-zinc-700 dark:text-white'
                            }`}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* PANEL DERECHO: TIMELINE GANTT (65%) */}
        <div className="flex-1 bg-slate-50 dark:bg-[#0a0a0a] overflow-auto relative">
          
          {/* HEADER DEL TIMELINE (Días) */}
          <div className="sticky top-0 z-20 flex bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 shadow-sm" style={{ width: Math.max(800, duracionTotalDias * DAY_WIDTH + 100) }}>
            {Array.from({ length: Math.max(30, duracionTotalDias + 5) }).map((_, i) => (
              <div 
                key={i} 
                className="flex-none border-r border-zinc-200 dark:border-zinc-800 text-[10px] font-bold text-zinc-400 flex items-end justify-center pb-1"
                style={{ width: DAY_WIDTH, height: 40 }}
              >
                D{i+1}
              </div>
            ))}
          </div>

          {/* CUERPO DEL TIMELINE (Grilla y Barras) */}
          <div className="relative pt-4 pb-12" style={{ width: Math.max(800, duracionTotalDias * DAY_WIDTH + 100) }}>
            
            {/* Líneas verticales de fondo */}
            <div className="absolute inset-0 flex pointer-events-none z-0">
               {Array.from({ length: Math.max(30, duracionTotalDias + 5) }).map((_, i) => (
                <div key={i} className="flex-none border-r border-zinc-200/50 dark:border-zinc-800/50 h-full" style={{ width: DAY_WIDTH }} />
              ))}
            </div>

            {/* Renderizado de las barras de tareas */}
            <div className="relative z-10 flex flex-col gap-4 px-1">
              {tareasCalculadas.map((t) => {
                // Calcular días desde el inicio absoluto del proyecto
                const offsetDias = Math.floor((t.inicioTemprano.getTime() - fechaProyectoMin.getTime()) / (1000 * 60 * 60 * 24));
                const leftPos = offsetDias * DAY_WIDTH;
                const widthPx = t.duracion * DAY_WIDTH;

                return (
                  <div key={t.id} className="relative h-8 flex items-center group">
                    <div 
                      className={`absolute h-6 rounded-md shadow-sm flex items-center overflow-hidden transition-all duration-300 ease-out
                        ${t.esRutaCritica 
                          ? 'bg-red-500 hover:bg-red-600 ring-2 ring-red-200 dark:ring-red-900' 
                          : 'bg-blue-500 hover:bg-blue-600 ring-2 ring-blue-200 dark:ring-blue-900'}
                      `}
                      style={{ 
                        left: `${leftPos}px`, 
                        width: `${widthPx}px` 
                      }}
                    >
                      {/* BARRA DE PROGRESO (AVANCE DE TERRENO) */}
                      {t.avance > 0 && (
                        <div 
                          className="absolute top-0 left-0 h-full bg-emerald-400 dark:bg-emerald-500 opacity-90 transition-all duration-500"
                          style={{ width: `${t.avance}%` }}
                        />
                      )}
                      
                      <span className="text-[10px] font-bold text-white truncate drop-shadow-sm px-2 relative z-10">
                        {t.id} {t.avance > 0 ? `(${t.avance}%)` : ''}
                      </span>
                    </div>

                    {/* Tooltip Hover (Opcional, flotante a la derecha) */}
                    <div 
                      className="absolute opacity-0 group-hover:opacity-100 transition-opacity bg-zinc-900 text-white text-[10px] p-2 rounded shadow-xl pointer-events-none z-20 whitespace-nowrap"
                      style={{ left: `${leftPos + widthPx + 10}px` }}
                    >
                      <p className="font-bold">{t.nombre}</p>
                      <p className="text-zinc-400">Duración: {t.duracion} días</p>
                      <p className="text-zinc-400">Holgura: {t.holgura} días</p>
                      <p className="text-emerald-400 mt-1 font-bold">Avance Real Terreno: {t.avance}%</p>
                      {t.esRutaCritica && <p className="text-red-400 font-bold mt-1">¡Ruta Crítica!</p>}
                    </div>

                    {/* Línea fantasma de holgura (Si tiene holgura, mostramos hasta dónde podría llegar) */}
                    {!t.esRutaCritica && t.holgura > 0 && (
                      <div 
                        className="absolute h-1 bg-blue-200 dark:bg-blue-900/50 rounded-full border border-dashed border-blue-400 dark:border-blue-700"
                        style={{ 
                          left: `${leftPos + widthPx}px`, 
                          width: `${t.holgura * DAY_WIDTH}px`,
                          top: '50%',
                          transform: 'translateY(-50%)'
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
