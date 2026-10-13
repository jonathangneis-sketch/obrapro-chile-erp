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
    <div className="flex flex-col h-[calc(100dvh-4rem)] min-h-[560px] bg-[var(--bg-elevated)] overflow-hidden">
      
      {/* HEADER NAVBAR */}
      <div className="flex-none bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 py-3 flex flex-wrap justify-between items-center gap-3 z-10 shadow-sm">
        <div className="flex items-center gap-4 min-w-0">
          <Link href="/dashboard" aria-label="Volver al panel" className="p-2 bg-[var(--bg-base)] rounded-lg hover:bg-[var(--border-subtle)] transition-colors">
            <ChevronLeft size={20} aria-hidden />
          </Link>
          <div>
            <h1 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Clock size={16} className="text-[var(--status-info)]" aria-hidden /> Laboratorio CPM (Gantt)
            </h1>
            <p className="text-[10px] uppercase font-bold tracking-widest text-[var(--text-muted)]">
              Demo Ruta Crítica Interactiva
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Duración Total Obra</p>
            <p className="text-xl font-black text-[var(--status-info)] font-mono">
              {duracionTotalDias} <span className="text-sm font-bold text-[var(--text-muted)]">días</span>
            </p>
          </div>
        </div>
      </div>

      {/* SPLIT SCREEN CONTAINER */}
      <div className="flex flex-col @3xl:flex-row flex-1 min-h-0 overflow-hidden">
        
        {/* PANEL IZQUIERDO: DATAGRID (35%) */}
        <div className="w-full @3xl:w-[35%] h-1/2 @3xl:h-auto shrink-0 flex flex-col border-b @3xl:border-b-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="p-4 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">Editor de Partidas</h2>
            <div className="flex gap-2">
              <span className="flex items-center gap-1 text-[10px] font-bold text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-2 py-1 rounded border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]">
                <div className="w-2 h-2 rounded-full bg-[var(--status-error)]" /> Crítica
              </span>
              <span className="flex items-center gap-1 text-[10px] font-bold text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] px-2 py-1 rounded border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]">
                <div className="w-2 h-2 rounded-full bg-[var(--status-success)]" /> Avance Real
              </span>
            </div>
          </div>
          
          <div className="flex-1 overflow-auto">
            <table data-tabla="matriz" className="w-full min-w-[360px] text-sm text-left">
              <thead className="sticky top-0 bg-[var(--bg-elevated)] shadow-sm z-10 text-[10px] uppercase font-bold text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 border-b border-[var(--border-subtle)]">Partida</th>
                  <th className="px-4 py-3 border-b border-[var(--border-subtle)] text-center">Pred.</th>
                  <th className="px-4 py-3 border-b border-[var(--border-subtle)] text-center">Duración (Días)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {tareasCalculadas.map((t) => (
                  <tr key={t.id} className={`hover:bg-[var(--bg-elevated)] transition-colors ${t.esRutaCritica ? 'bg-[color-mix(in_srgb,var(--status-error)_30%,transparent)] ' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full ${t.esRutaCritica ? 'bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)]' : 'bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)]'}`}>
                          {t.id}
                        </span>
                        <p className={`font-bold text-xs ${t.esRutaCritica ? 'text-[var(--status-error)] ' : 'text-[var(--text-primary)] '}`}>
                          {t.nombre}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-mono text-[var(--text-muted)]">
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
                              ? 'bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] focus:border-[var(--status-error)] ' 
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--status-info)] '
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
        <div className="flex-1 min-h-0 bg-[var(--bg-elevated)] overflow-auto relative">
          
          {/* HEADER DEL TIMELINE (Días) */}
          <div className="sticky top-0 z-20 flex bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] backdrop-blur-md border-b border-[var(--border-subtle)] shadow-sm" style={{ width: Math.max(800, duracionTotalDias * DAY_WIDTH + 100) }}>
            {Array.from({ length: Math.max(30, duracionTotalDias + 5) }).map((_, i) => (
              <div 
                key={i} 
                className="flex-none border-r border-[var(--border-subtle)] text-[10px] font-bold text-[var(--text-muted)] flex items-end justify-center pb-1"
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
                <div key={i} className="flex-none border-r border-[color-mix(in_srgb,var(--border-subtle)_50%,transparent)] h-full" style={{ width: DAY_WIDTH }} />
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
                          ? 'bg-[var(--status-error)] hover:brightness-110 ring-2 ring-[color-mix(in_srgb,var(--status-error)_30%,transparent)] ' 
                          : 'bg-[var(--status-info)] hover:brightness-110 ring-2 ring-[color-mix(in_srgb,var(--status-info)_30%,transparent)] '}
                      `}
                      style={{ 
                        left: `${leftPos}px`, 
                        width: `${widthPx}px` 
                      }}
                    >
                      {/* BARRA DE PROGRESO (AVANCE DE TERRENO) */}
                      {t.avance > 0 && (
                        <div 
                          className="absolute top-0 left-0 h-full bg-[color-mix(in_srgb,var(--status-success)_40%,transparent)] opacity-90 transition-all duration-500"
                          style={{ width: `${t.avance}%` }}
                        />
                      )}
                      
                      <span className="text-[10px] font-bold text-[var(--bg-surface)] truncate drop-shadow-sm px-2 relative z-10">
                        {t.id} {t.avance > 0 ? `(${t.avance}%)` : ''}
                      </span>
                    </div>

                    {/* Tooltip Hover (Opcional, flotante a la derecha) */}
                    <div 
                      className="absolute opacity-0 group-hover:opacity-100 transition-opacity bg-[var(--text-primary)] text-[var(--bg-surface)] text-[10px] p-2 rounded shadow-xl pointer-events-none z-20 whitespace-nowrap"
                      style={{ left: `${leftPos + widthPx + 10}px` }}
                    >
                      <p className="font-bold">{t.nombre}</p>
                      <p className="text-[var(--text-muted)]">Duración: {t.duracion} días</p>
                      <p className="text-[var(--text-muted)]">Holgura: {t.holgura} días</p>
                      <p className="text-[var(--status-success)] mt-1 font-bold">Avance Real Terreno: {t.avance}%</p>
                      {t.esRutaCritica && <p className="text-[var(--status-error)] font-bold mt-1">¡Ruta Crítica!</p>}
                    </div>

                    {/* Línea fantasma de holgura (Si tiene holgura, mostramos hasta dónde podría llegar) */}
                    {!t.esRutaCritica && t.holgura > 0 && (
                      <div 
                        className="absolute h-1 bg-[color-mix(in_srgb,var(--status-info)_20%,transparent)] rounded-full border border-dashed border-[color-mix(in_srgb,var(--status-info)_50%,transparent)]"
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
