"use client";

import React, { useState } from "react";
import { HelpCircle, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface InfoTooltipProps {
  title: string;
  normativa: string;
  description: string;
  steps: string[];
}

export default function InfoTooltip({
  title,
  normativa,
  description,
  steps,
}: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        onMouseEnter={() => setIsOpen(true)}
        className="w-8 h-8 rounded-full bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 flex items-center justify-center transition-colors border border-blue-500/20 group"
      >
        <HelpCircle
          size={16}
          className="group-hover:scale-110 transition-transform"
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 bg-[var(--bg-surface)]/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-lg bg-[var(--bg-surface)]/90 border border-[var(--border-default)] rounded-3xl shadow-2xl overflow-hidden backdrop-blur-md"
            >
              <div className="p-6 border-b border-[var(--border-default)] flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-widest">
                    {title}
                  </h3>
                  <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mt-1">
                    Normativa Aplicada: {normativa}
                  </p>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-white rounded-full transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div>
                  <h4 className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest mb-2">
                    Funcionamiento Técnico
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {description}
                  </p>
                </div>

                <div>
                  <h4 className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest mb-3">
                    Instrucciones Operativas
                  </h4>
                  <ul className="space-y-3">
                    {steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {step}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
