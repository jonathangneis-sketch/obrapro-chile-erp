"use client";

import React from "react";
import { useTheme, type ThemeId } from "@/contexts/ThemeContext";
import { Palette, Check, X, Monitor } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function ThemeSelector({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { themes, themeDefinition, setTheme } = useTheme();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-xl bg-[#0f172a] border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden relative z-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-700/40">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-engineering-red rounded-lg flex items-center justify-center">
              <Palette size={16} className="text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Tema Visual</h2>
              <p className="text-xs text-slate-500 mt-0.5">Elige la apariencia de la plataforma</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-slate-200 transition-colors rounded-lg hover:bg-white/5">
            <X size={16} />
          </button>
        </div>

        {/* Temas */}
        <div className="p-6">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Monitor size={12} /> Temas disponibles
          </p>
          <div className="grid grid-cols-2 gap-3">
            {themes.map((t) => {
              const isActive = themeDefinition.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id as ThemeId)}
                  className={cn(
                    "flex items-center gap-3 p-4 rounded-xl border text-left transition-all",
                    isActive
                      ? "border-engineering-red/50 bg-engineering-red/10"
                      : "border-slate-700/40 bg-slate-800/40 hover:border-slate-600/60 hover:bg-slate-700/40"
                  )}
                >
                  {/* Swatch */}
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 border border-white/10 overflow-hidden"
                    style={{ backgroundColor: t.preview.bg }}
                  >
                    <div className="w-full h-1/2" style={{ backgroundColor: t.preview.primary }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-xs font-medium leading-tight truncate", isActive ? "text-slate-100" : "text-slate-300")}>
                      {t.name}
                    </p>
                    <div className="flex gap-1 mt-1.5">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.preview.primary }} />
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.preview.accent }} />
                    </div>
                  </div>
                  {isActive && <Check size={14} className="text-engineering-red shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-6 pb-5">
          <p className="text-[10px] text-slate-700 text-center">
            Preferencia guardada automáticamente · Estudios MVP
          </p>
        </div>
      </motion.div>
    </div>
  );
}
