"use client";

import React from 'react';
import { useElectricoStore } from './lib/store';
import { TopProgressBar } from './ui/TopProgressBar';
import { FloatingSummary } from './ui/FloatingSummary';
import { Fase0_Portada } from './fases/Fase0_Portada';
import { AnimatePresence, motion } from 'framer-motion';

export function WizardV2() {
  const currentPhase = useElectricoStore(s => s.currentPhase);

  return (
    <div className="min-h-screen bg-[#050505]">
      <TopProgressBar />
      
      <div className="max-w-[1600px] mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Columna Principal - Flujo de Fases */}
          <div className="lg:col-span-8 xl:col-span-9">
            <AnimatePresence mode="wait">
              {currentPhase === 0 && (
                <motion.div key="fase0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <Fase0_Portada />
                </motion.div>
              )}
              {currentPhase > 0 && (
                <motion.div key="fase_placeholder" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="p-12 text-center text-zinc-500 border border-dashed border-[#222] rounded-xl">
                  Fase {currentPhase} en construcción...
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Columna Lateral - Resumen Sticky */}
          <div className="lg:col-span-4 xl:col-span-3">
            <FloatingSummary />
          </div>

        </div>
      </div>
    </div>
  );
}
