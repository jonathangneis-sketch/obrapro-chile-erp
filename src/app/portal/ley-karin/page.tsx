"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldAlert, Lock, Send, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function LeyKarinPortal() {
  const [anonimo, setAnonimo] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [identidad, setIdentidad] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simular envío encriptado
    setTimeout(() => {
      setLoading(false);
      setEnviado(true);
    }, 1500);
  };

  if (enviado) {
    return (
      <div className="flex-1 p-6 flex items-center justify-center h-full">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-4 max-w-sm">
          <div className="w-20 h-20 mx-auto bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/30">
            <CheckCircle2 size={40} />
          </div>
          <h2 className="text-2xl font-black text-[var(--text-primary)]">Denuncia Recibida</h2>
          <p className="text-[var(--text-secondary)]">Tu caso ha sido encriptado y enviado directamente a la jefatura de Recursos Humanos bajo estricta confidencialidad (Ley 21.643).</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-8 max-w-lg mx-auto w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center mb-8 space-y-3">
        <div className="w-16 h-16 mx-auto bg-purple-500/10 text-purple-600 rounded-full flex items-center justify-center border border-purple-500/20">
          <ShieldAlert size={32} />
        </div>
        <h2 className="text-2xl font-black font-sora text-[var(--text-primary)] tracking-tight">Canal de Denuncias</h2>
        <p className="text-[14px] text-[var(--text-secondary)] font-medium">Ley Karín (Prevención del Acoso y Violencia).</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-[var(--bg-surface)] p-6 md:p-8 rounded-[2rem] border border-[var(--border-subtle)] shadow-xl space-y-6">
        
        <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-xl flex gap-3 text-purple-700 text-sm">
          <Lock className="shrink-0 mt-0.5" size={18} />
          <p className="font-medium">Este canal es estrictamente confidencial. La información enviada está protegida y encriptada.</p>
        </div>

        <div className="space-y-3">
          <label className="text-sm font-bold text-[var(--text-primary)]">Privacidad</label>
          <div className="flex bg-[var(--bg-elevated)] p-1 rounded-xl border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setAnonimo(true)}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${anonimo ? 'bg-purple-500 text-white shadow-md' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              100% Anónimo
            </button>
            <button
              type="button"
              onClick={() => setAnonimo(false)}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${!anonimo ? 'bg-purple-500 text-white shadow-md' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              Dar mis datos
            </button>
          </div>
        </div>

        <AnimatePresence>
          {!anonimo && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-2 overflow-hidden">
              <label className="text-sm font-bold text-[var(--text-primary)]">Tus Datos</label>
              <input
                type="text"
                required={!anonimo}
                value={identidad}
                onChange={(e) => setIdentidad(e.target.value)}
                placeholder="Nombre completo y Cargo"
                className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all text-[var(--text-primary)]"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          <label className="text-sm font-bold text-[var(--text-primary)] flex justify-between">
            Descripción de los hechos
            <span className="text-[var(--text-muted)] font-normal">Requerido</span>
          </label>
          <textarea
            required
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder="Describe qué sucedió, cuándo, dónde y quiénes estuvieron involucrados..."
            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm h-32 resize-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all text-[var(--text-primary)]"
          />
        </div>

        <div className="bg-rose-500/10 p-3 rounded-xl flex gap-2 items-start">
          <AlertTriangle className="text-rose-500 shrink-0 mt-0.5" size={16} />
          <p className="text-xs text-rose-600 font-medium">Realizar una denuncia falsa es una falta grave que puede conllevar sanciones legales o despido.</p>
        </div>

        <button
          type="submit"
          disabled={loading || !mensaje.trim()}
          className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl px-6 py-4 text-[15px] font-black shadow-[0_4px_12px_rgba(147,51,234,0.3)] transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <span className="flex items-center gap-2"><span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Procesando...</span>
          ) : (
            <><Send size={18} /> Enviar Denuncia Segura</>
          )}
        </button>
      </form>
    </div>
  );
}
