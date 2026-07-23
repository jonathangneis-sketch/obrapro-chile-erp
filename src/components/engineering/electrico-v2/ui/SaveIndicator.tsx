"use client";

import React from 'react';
import { useAutoSave } from '../lib/useAutoSave';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Loader2 } from 'lucide-react';

export function SaveIndicator({ dataDependency }: { dataDependency: any }) {
  const { status, statusText } = useAutoSave(dataDependency);

  return (
    <div className="flex items-center gap-2 text-xs font-medium text-zinc-400 bg-[#0A0A0A] border border-[#1A1A1A] px-3 py-1.5 rounded-full">
      <AnimatePresence mode="wait">
        {status === 'saving' ? (
          <motion.div key="saving" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2D6BE4]" />
          </motion.div>
        ) : (
          <motion.div key="saved" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
          </motion.div>
        )}
      </AnimatePresence>
      <span>{statusText || 'Guardado recién'}</span>
    </div>
  );
}
