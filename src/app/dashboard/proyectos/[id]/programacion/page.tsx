"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Calendar, Download, Play, Plus, Clock, AlertCircle } from "lucide-react";

export default function ProgramacionPage() {
  const { id } = useParams();

  // MOCK Gantt tasks
  const TASKS = [
    { id: 1, name: "Instalación de Faenas", start: 1, duration: 2, progress: 100, color: "bg-green-500" },
    { id: 2, name: "Trazado y Niveles", start: 3, duration: 1, progress: 100, color: "bg-green-500" },
    { id: 3, name: "Excavación Masiva", start: 4, duration: 4, progress: 60, color: "bg-blue-500" },
    { id: 4, name: "Fundaciones H30", start: 8, duration: 5, progress: 0, color: "bg-gray-300" },
    { id: 5, name: "Muros de Contención", start: 13, duration: 6, progress: 0, color: "bg-gray-300" },
  ];

  const DAYS = Array.from({ length: 20 }, (_, i) => i + 1);

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/resumen`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              Programación de Obra <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">Ruta Crítica</span>
            </h1>
            <p className="text-sm text-gray-500">Carta Gantt y control de plazos</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <Calendar size={16} />
            Vista Mensual
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Play size={16} />
            Actualizar Avance
          </button>
        </div>
      </div>

      {/* METRICS */}
      <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex gap-6 shrink-0">
        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex items-center gap-4 min-w-[200px]">
          <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
            <Clock size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Día de Proyecto</div>
            <div className="text-xl font-bold text-gray-900">Día 12</div>
          </div>
        </div>
        
        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex items-center gap-4 min-w-[200px]">
          <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
            <AlertCircle size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Desviación (SPI)</div>
            <div className="text-xl font-bold text-red-600">-2 Días</div>
          </div>
        </div>
      </div>

      {/* GANTT VIEW */}
      <div className="flex-1 overflow-auto p-6">
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
          {/* Header Row */}
          <div className="flex border-b border-gray-200 bg-gray-50">
            <div className="w-64 shrink-0 px-4 py-3 border-r border-gray-200 text-xs font-semibold text-gray-500 uppercase">
              Actividad
            </div>
            <div className="flex-1 flex overflow-hidden relative">
              {DAYS.map(day => (
                <div key={day} className="w-12 shrink-0 border-r border-gray-200 text-center py-3 text-xs font-semibold text-gray-400">
                  {day}
                </div>
              ))}
            </div>
          </div>

          {/* Task Rows */}
          <div className="relative">
            {/* Current Day Line */}
            <div className="absolute top-0 bottom-0 border-l-2 border-red-500 z-10" style={{ left: "calc(256px + (12 * 48px) - 24px)" }}>
              <div className="absolute -top-1 -left-1.5 w-3 h-3 bg-red-500 rounded-full"></div>
            </div>

            {TASKS.map(task => (
              <div key={task.id} className="flex border-b border-gray-100 hover:bg-gray-50/50 transition-colors">
                <div className="w-64 shrink-0 px-4 py-3 border-r border-gray-200 text-sm font-medium text-gray-900 truncate">
                  {task.name}
                </div>
                <div className="flex-1 flex relative">
                  {/* Grid Lines */}
                  {DAYS.map(day => (
                    <div key={day} className="w-12 shrink-0 border-r border-gray-100/50 h-full"></div>
                  ))}
                  
                  {/* Gantt Bar */}
                  <div 
                    className={`absolute top-1/2 -translate-y-1/2 h-6 rounded-md shadow-sm ${task.color} flex items-center overflow-hidden`}
                    style={{
                      left: `${(task.start - 1) * 48 + 4}px`,
                      width: `${task.duration * 48 - 8}px`
                    }}
                  >
                    {task.progress > 0 && (
                      <div 
                        className="bg-black/20 h-full" 
                        style={{ width: `${task.progress}%` }}
                      />
                    )}
                  </div>
                  
                  {/* Progress Text */}
                  <div 
                    className="absolute top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-600"
                    style={{
                      left: `${(task.start - 1 + task.duration) * 48 + 8}px`,
                    }}
                  >
                    {task.progress}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
