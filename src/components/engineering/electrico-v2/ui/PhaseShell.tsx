"use client";

import React from 'react';
import { SaveIndicator } from './SaveIndicator';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';

interface PhaseShellProps {
  title: string;
  subtitle: string;
  normaRef: string;
  dataDependency: any; // Used to trigger the save indicator
  children: React.ReactNode;
}

export function PhaseShell({ title, subtitle, normaRef, dataDependency, children }: PhaseShellProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl overflow-hidden"
    >
      <div className="bg-[#111] px-6 py-5 border-b border-[#1A1A1A] flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-white mb-1">{title}</h2>
          <p className="text-zinc-400 text-sm">{subtitle}</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <SaveIndicator dataDependency={dataDependency} />
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 bg-[#1A1A1A] px-2 py-1 rounded-md">
            <Info className="w-3.5 h-3.5" />
            {normaRef}
          </div>
        </div>
      </div>
      
      <div className="p-6">
        {children}
      </div>
    </motion.div>
  );
}
