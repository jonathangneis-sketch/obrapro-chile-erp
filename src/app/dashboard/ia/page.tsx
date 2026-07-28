"use client";

import React, { useState } from "react";
import { Sparkles, Send, Bot, FileText, Settings, Code } from "lucide-react";

export default function AsistenteIAPage() {
  const [prompt, setPrompt] = useState("");

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            ObraPro AI <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800 uppercase">Beta</span>
          </h1>
          <p className="text-sm text-gray-500">Asistente normativo y analista de datos de proyectos</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-md transition-colors">
            <Settings size={20} />
          </button>
        </div>
      </div>
      
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 relative">
        <div className="flex-1 overflow-auto p-6 flex flex-col items-center justify-center">
          <div className="text-center max-w-lg mx-auto">
            <div className="w-20 h-20 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 transform rotate-3">
              <Bot size={40} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-3">¿En qué te ayudo hoy?</h2>
            <p className="text-gray-500 mb-8">
              Puedo analizar estados de pago, revisar normativas de construcción (OGUC, RIDAA, RIC) o buscar partidas específicas en tus APUs.
            </p>
            
            <div className="grid grid-cols-2 gap-4 text-left">
              <button className="p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:border-indigo-400 hover:shadow-md transition-all group">
                <FileText size={18} className="text-indigo-500 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-semibold text-gray-900 text-sm">Resumir Norma OGUC</div>
                <div className="text-xs text-gray-500 mt-1">Capítulo 4, seguridad contra incendios.</div>
              </button>
              <button className="p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:border-indigo-400 hover:shadow-md transition-all group">
                <Code size={18} className="text-indigo-500 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-semibold text-gray-900 text-sm">Crear Script APU</div>
                <div className="text-xs text-gray-500 mt-1">Generar macro para Excel de presupuesto.</div>
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 bg-white border-t border-gray-200">
          <div className="max-w-3xl mx-auto relative">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
              <Sparkles size={20} className="text-indigo-500" />
            </div>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Pregúntale a ObraPro AI sobre tus proyectos..."
              className="w-full pl-12 pr-16 py-4 bg-gray-50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-gray-900 shadow-sm"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && prompt) {
                  setPrompt("");
                  // trigger AI
                }
              }}
            />
            <button 
              className={`absolute inset-y-2 right-2 px-4 rounded-lg flex items-center justify-center transition-colors ${prompt ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
              disabled={!prompt}
            >
              <Send size={18} />
            </button>
          </div>
          <div className="text-center mt-3 text-[11px] text-gray-400">
            ObraPro AI puede cometer errores. Verifica la información técnica con los ingenieros especialistas.
          </div>
        </div>
      </div>
    </div>
  );
}
