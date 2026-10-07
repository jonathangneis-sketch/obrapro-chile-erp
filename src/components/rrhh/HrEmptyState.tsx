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
    <div className="flex flex-col gap-8 p-4 @md:p-6 @3xl:p-12 bg-[var(--bg-base)]">
      <div className="flex flex-col gap-4 max-w-5xl mx-auto w-full">
        <BackLink href="/dashboard/rrhh" label="Centro de Operaciones" />
        
        <div className="mt-6 flex flex-col items-center justify-center text-center p-6 @md:p-12 @3xl:p-24 bg-[var(--bg-surface)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] rounded-none shadow-sm relative overflow-hidden">
          
          {/* Ethereal Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[300px] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] blur-[80px] rounded-full pointer-events-none" />

          <div className="w-20 h-20 bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] text-[var(--status-info)] rounded-3xl flex items-center justify-center mb-8 border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
            {icon}
          </div>
          
          <h1 className="text-3xl @2xl:text-4xl break-words font-black text-[var(--text-primary)] mb-4 tracking-tight">
            {title}
          </h1>
          
          <p className="text-base font-medium text-[var(--text-muted)] max-w-lg mb-10 leading-relaxed">
            {description}
          </p>
          
          <button 
            onClick={handleAction}
            className="group relative inline-flex items-center gap-3 px-8 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] rounded-full font-bold text-[15px] shadow-lg hover:scale-105 transition-all duration-300"
          >
            {actionLabel}
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}
