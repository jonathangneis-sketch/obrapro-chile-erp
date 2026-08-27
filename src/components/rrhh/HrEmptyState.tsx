"use client";

import React from "react";
import { BackLink } from "@/components/kernel/BackLink";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

interface HrEmptyStateProps {
  title: string;
  description: string;
  actionLabel: string;
  icon: React.ReactNode;
}

export function HrEmptyState({ title, description, actionLabel, icon }: HrEmptyStateProps) {
  const handleAction = () => {
    toast.info(`Conectando backend para: ${actionLabel}`);
  };

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-screen bg-zinc-50 dark:bg-[#050505]">
      <div className="flex flex-col gap-4 max-w-5xl mx-auto w-full">
        <BackLink href="/dashboard/rrhh" label="Centro de Operaciones" />
        
        <div className="mt-6 flex flex-col items-center justify-center text-center p-12 md:p-24 bg-white dark:bg-zinc-900/50 border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm relative overflow-hidden">
          
          {/* Ethereal Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[300px] bg-blue-500/10 blur-[80px] rounded-full pointer-events-none" />

          <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-3xl flex items-center justify-center mb-8 border border-blue-100 dark:border-blue-800/30">
            {icon}
          </div>
          
          <h1 className="text-3xl md:text-4xl font-black text-zinc-900 dark:text-white mb-4 tracking-tight">
            {title}
          </h1>
          
          <p className="text-base font-medium text-zinc-500 dark:text-zinc-400 max-w-lg mb-10 leading-relaxed">
            {description}
          </p>
          
          <button 
            onClick={handleAction}
            className="group relative inline-flex items-center gap-3 px-8 py-4 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-full font-bold text-[15px] shadow-lg hover:scale-105 transition-all duration-300"
          >
            {actionLabel}
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}
