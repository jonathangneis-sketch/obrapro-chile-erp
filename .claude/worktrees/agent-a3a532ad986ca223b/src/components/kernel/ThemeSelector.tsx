"use client";

import React from "react";
import { useTheme } from "@/contexts/ThemeContext";
import { 
  Palette, 
  Type, 
  Layout, 
  Check, 
  Settings,
  X,
  Type as FontIcon,
  Sun,
  Moon,
  Monitor
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export default function ThemeSelector({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const { themes, currentTheme, setThemeById, customStyles, setCustomStyles } = useTheme();

  const fontOptions = [
    { name: 'Outfit', value: 'Outfit' },
    { name: 'Inter', value: 'Inter' },
    { name: 'Roboto', value: 'Roboto' },
    { name: 'Montserrat', value: 'Montserrat' },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="w-full max-w-2xl bg-white rounded-[3rem] border border-slate-100 shadow-2xl overflow-hidden relative z-10"
      >
        {/* Header */}
        <div className="p-10 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-5">
            <div className="p-4 bg-engineering-navy text-white rounded-2xl shadow-lg">
              <Palette size={24} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-engineering-navy uppercase tracking-tighter">Motor Estético</h2>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Personalización Institucional Estudios MVP</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 text-slate-300 hover:text-engineering-red transition-colors">
            <X size={24} />
          </button>
        </div>

        <div className="p-10 space-y-12">
          
          {/* Preset Themes */}
          <section className="space-y-6">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] flex items-center gap-3">
              <Monitor size={16} /> Paletas Predeterminadas
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {themes.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setThemeById(t.id)}
                  className={cn(
                    "flex items-center gap-4 p-5 rounded-[2rem] border transition-all text-left group",
                    currentTheme.id === t.id 
                      ? "bg-slate-900 border-slate-900 shadow-xl" 
                      : "bg-white border-slate-100 hover:border-engineering-navy/20"
                  )}
                >
                  <div 
                    className="w-12 h-12 rounded-2xl border border-white/10 shrink-0 shadow-inner"
                    style={{ backgroundColor: t.background }}
                  />
                  <div className="flex-1">
                    <p className={cn("text-[12px] font-black uppercase tracking-tight", currentTheme.id === t.id ? "text-white" : "text-engineering-navy")}>
                      {t.name}
                    </p>
                    <div className="flex gap-1 mt-1">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.primary }} />
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.accent }} />
                    </div>
                  </div>
                  {currentTheme.id === t.id && <Check className="text-white" size={18} />}
                </button>
              ))}
            </div>
          </section>

          {/* Typography Selector */}
          <section className="space-y-6">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] flex items-center gap-3">
              <FontIcon size={16} /> Tipo de Letra (Typography)
            </h3>
            <div className="flex flex-wrap gap-3">
              {fontOptions.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setCustomStyles({ typography: f.value as any })}
                  style={{ fontFamily: f.value }}
                  className={cn(
                    "px-8 py-4 rounded-2xl border text-sm font-black transition-all",
                    customStyles.typography === f.value 
                      ? "bg-engineering-red text-white border-engineering-red shadow-lg scale-105" 
                      : "bg-white border-slate-100 text-slate-400 hover:border-slate-300"
                  )}
                >
                  {f.name}
                </button>
              ))}
            </div>
          </section>

          {/* Custom Color Overrides */}
          <section className="space-y-6 pb-4">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] flex items-center gap-3">
              <Settings size={16} /> Modificadores de Tono
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[9px] font-black text-slate-300 uppercase tracking-widest block ml-2">Fondo de Página (Background)</label>
                <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <input 
                    type="color" 
                    value={customStyles.background} 
                    onChange={(e) => setCustomStyles({ background: e.target.value })}
                    className="w-12 h-12 rounded-xl cursor-pointer border-none bg-transparent"
                  />
                  <input 
                    type="text" 
                    value={customStyles.background.toUpperCase()} 
                    onChange={(e) => setCustomStyles({ background: e.target.value })}
                    className="bg-transparent border-none text-[12px] font-black text-engineering-navy outline-none w-full tracking-widest"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[9px] font-black text-slate-300 uppercase tracking-widest block ml-2">Color de Letras (Foreground)</label>
                <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <input 
                    type="color" 
                    value={customStyles.foreground} 
                    onChange={(e) => setCustomStyles({ foreground: e.target.value })}
                    className="w-12 h-12 rounded-xl cursor-pointer border-none bg-transparent"
                  />
                  <input 
                    type="text" 
                    value={customStyles.foreground.toUpperCase()} 
                    onChange={(e) => setCustomStyles({ foreground: e.target.value })}
                    className="bg-transparent border-none text-[12px] font-black text-engineering-navy outline-none w-full tracking-widest"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer info */}
        <div className="p-8 bg-slate-900 text-center">
           <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.6em]">Ajustes de Renderizado en Tiempo Real // Estudios MVP V6.0</p>
        </div>
      </motion.div>
    </div>
  );
}
