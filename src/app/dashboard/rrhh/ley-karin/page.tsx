"use client";

import React, { useState } from "react";
import { ShieldAlert, Send, Lock, FileText, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function LeyKarinPage() {
  const [denunciaType, setDenunciaType] = useState<"identificada" | "anonima">("identificada");
  const [submitted, setSubmitted] = useState(false);

  if (submitted) {
    return (
      <div className="flex flex-col gap-8 p-6 md:p-12 min-h-screen bg-zinc-50 dark:bg-[#050505] items-center justify-center">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-12 max-w-lg w-full text-center shadow-xl">
          <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={40} />
          </div>
          <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-4 tracking-tight">Denuncia Registrada</h2>
          <p className="text-zinc-500 dark:text-zinc-400 mb-8 leading-relaxed">
            Tu denuncia ha sido ingresada de forma segura bajo el folio <strong>#LK-2026-089</strong>. 
            El comité investigador tiene un plazo máximo de 30 días hábiles para emitir una resolución según la Ley 21.643.
          </p>
          <button 
            onClick={() => setSubmitted(false)}
            className="w-full py-3.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-xl hover:bg-zinc-800 transition-colors"
          >
            Volver al Inicio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-screen bg-zinc-50 dark:bg-[#050505]">
      <div className="max-w-[800px] mx-auto w-full flex flex-col gap-6">
        <div className="mt-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full text-xs font-black uppercase tracking-wider mb-4 border border-rose-100 dark:border-rose-500/20">
            <ShieldAlert size={14} /> Canal Confidencial
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-zinc-900 dark:text-white tracking-tight">
            Portal Ley Karin (Ley 21.643)
          </h1>
          <p className="text-zinc-500 dark:text-zinc-400 mt-2 text-lg">
            Canal oficial para denuncias por acoso laboral, sexual o violencia en el trabajo. 
            Garantizamos confidencialidad y medidas de resguardo inmediatas.
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 md:p-10 shadow-sm mt-4">
          <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-2xl mb-8">
            <button 
              onClick={() => setDenunciaType("identificada")}
              className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all " + (denunciaType === "identificada" ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm" : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300")}
            >
              Denuncia Identificada
            </button>
            <button 
              onClick={() => setDenunciaType("anonima")}
              className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2 " + (denunciaType === "anonima" ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm" : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300")}
            >
              <Lock size={16} /> Denuncia Anónima
            </button>
          </div>

          <form 
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              toast.success("Denuncia enviada de forma segura");
              setSubmitted(true);
            }}
          >
            {denunciaType === "identificada" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">RUT</label>
                  <input required type="text" className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors" placeholder="12.345.678-9" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Nombre Completo</label>
                  <input required type="text" className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors" placeholder="Ej. Juan Pérez" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Cargo</label>
                  <input required type="text" className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors" placeholder="Ej. Jornal" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Obra o Faena</label>
                  <select className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors">
                    <option>Edificio Costanera</option>
                    <option>Parque Bicentenario</option>
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tipo de Infracción</label>
              <select className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors">
                <option>Acoso Laboral</option>
                <option>Acoso Sexual</option>
                <option>Violencia en el Trabajo</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Relato de los Hechos</label>
              <textarea 
                required
                rows={6}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:border-blue-500 outline-none transition-colors resize-none" 
                placeholder="Describe detalladamente qué ocurrió, fechas aproximadas, personas involucradas y testigos si los hay..."
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Pruebas Adjuntas (Opcional)</label>
              <div className="border-2 border-dashed border-zinc-200 dark:border-zinc-700 rounded-xl p-8 text-center bg-zinc-50 dark:bg-zinc-900/30 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer">
                <FileText className="mx-auto text-zinc-400 mb-2" size={24} />
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Arrastra archivos aquí o haz clic para subir</p>
                <p className="text-xs text-zinc-500 mt-1">Fotos, capturas, audios (Máx 25MB)</p>
              </div>
            </div>

            <div className="pt-6">
              <button 
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg transition-colors"
              >
                <Send size={18} />
                Enviar Denuncia
              </button>
              <p className="text-center text-xs text-zinc-500 mt-4 flex items-center justify-center gap-1.5">
                <Lock size={12} />
                Toda la información es encriptada y manejada con estricta confidencialidad.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
