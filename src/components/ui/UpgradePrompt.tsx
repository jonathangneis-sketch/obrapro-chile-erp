"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, Sparkles, Zap, ShieldCheck, X, ArrowRight } from "lucide-react";

interface UpgradePromptProps {
  isOpen: boolean;
  onClose: () => void;
  featureName: string;
}

/**
 * Modal de Upgrade — Guía al usuario a la página de Billing real.
 * NO simula upgrades. La activación del plan PRO ocurre exclusivamente
 * a través del Checkout de Flow (pasarela de pagos).
 */
export default function UpgradePrompt({ isOpen, onClose, featureName }: UpgradePromptProps) {
  const router = useRouter();

  const handleUpgrade = () => {
    onClose();
    router.push("/dashboard/billing");
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[999]"
          />
          <div className="fixed inset-0 flex items-center justify-center z-[1000] pointer-events-none p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="pointer-events-auto relative w-full max-w-lg bg-[var(--bg-base)] border border-[var(--border-default)] rounded-3xl overflow-hidden shadow-2xl"
            >
              {/* Decorative Header */}
              <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent pointer-events-none" />
              
              <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors z-10"
              >
                <X size={20} />
              </button>

              <div className="p-8 relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center mb-6 shadow-lg shadow-orange-500/30">
                  <Crown size={32} className="text-white" />
                </div>
                
                <h2 className="text-2xl font-black mb-2 text-[var(--text-primary)] leading-tight">
                  Desbloquea {featureName} con PRO
                </h2>
                <p className="text-[var(--text-secondary)] mb-8 text-sm leading-relaxed">
                  Para acceder a automatizaciones y ahorrar horas de traspaso de datos, actualiza a nuestro plan profesional. El software trabajará por ti.
                </p>

                <div className="space-y-4 mb-8">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 p-1 rounded-full bg-amber-500/10 text-amber-500">
                      <Zap size={14} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">Puente ERP Automático</h4>
                      <p className="text-xs text-[var(--text-muted)]">Envía cálculos directo a partidas APU sin copiar y pegar.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 p-1 rounded-full bg-amber-500/10 text-amber-500">
                      <Sparkles size={14} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">Memorias en PDF</h4>
                      <p className="text-xs text-[var(--text-muted)]">Generación ilimitada de memorias oficiales con tu logo.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 p-1 rounded-full bg-amber-500/10 text-amber-500">
                      <ShieldCheck size={14} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">Proyectos Ilimitados</h4>
                      <p className="text-xs text-[var(--text-muted)]">Sin límites de uso para todos tus desarrollos de ingeniería.</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] mb-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                      Plan PRO
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-[var(--text-primary)]">$49</span>
                      <span className="text-xs text-[var(--text-muted)]">/mes</span>
                    </div>
                  </div>
                  <button
                    onClick={handleUpgrade}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-xl text-sm font-bold hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/25"
                  >
                    Ver Planes <ArrowRight size={14} />
                  </button>
                </div>
                
                <p className="text-center text-[10px] text-[var(--text-muted)]">
                  Pago seguro con Flow · Cancela cuando quieras
                </p>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
