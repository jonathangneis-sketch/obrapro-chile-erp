"use client";

import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface BaseProps {
  children: React.ReactNode;
  className?: string;
}

export const TechnicalGlass = ({ children, className }: BaseProps) => (
  <div className={cn(
    "bg-white dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-premium relative group transition-all duration-500 hover:shadow-2xl backdrop-blur-md",
    className
  )}>
    <div className="relative z-20">
      {children}
    </div>
  </div>
);

export const StatusBadge = ({ status, variant = "neutral" }: { status: string, variant?: "cyan" | "orange" | "neutral" | "green" | "navy" | "red" }) => {
  const colors = {
    cyan: "bg-blue-50 dark:bg-blue-950/20 text-engineering-navy dark:text-blue-300 border-blue-100 dark:border-blue-900/30 shadow-sm",
    navy: "bg-slate-100 dark:bg-slate-800 text-engineering-navy dark:text-slate-200 border-slate-200 dark:border-slate-700 shadow-sm",
    orange: "bg-red-50 dark:bg-red-950/20 text-engineering-red dark:text-red-400 border-red-100 dark:border-red-900/30 shadow-sm",
    red: "bg-red-50 dark:bg-red-950/20 text-engineering-red dark:text-red-400 border-red-100 dark:border-red-900/30 shadow-sm",
    green: "bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 border-green-100 dark:border-green-900/30 shadow-sm",
    neutral: "bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800"
  };

  return (
    <div className={cn(
      "px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] border transition-all duration-500",
      colors[variant as keyof typeof colors] || colors.neutral
    )}>
      <div className="flex items-center gap-2.5">
        <div className={cn("w-1.5 h-1.5 rounded-full", 
          variant === "cyan" ? "bg-engineering-navy dark:bg-blue-400" : 
          variant === "navy" ? "bg-engineering-navy dark:bg-slate-300" : 
          variant === "orange" ? "bg-engineering-red" :
          variant === "red" ? "bg-engineering-red" :
          variant === "green" ? "bg-green-650" :
          "bg-slate-450"
        )} />
        {status}
      </div>
    </div>
  );
};

export const HUDFrame = ({ children, title, className }: { children: React.ReactNode, title?: string, className?: string }) => (
  <div className={cn("bg-slate-50/50 dark:bg-slate-950/30 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 relative", className)}>
    {title && (
      <div className="absolute -top-3 left-8 px-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-full">
        <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">{title}</span>
      </div>
    )}
    {children}
  </div>
);

export const DataMetric = ({ label, value, trend, unit, subValue }: { label: string, value: string | number, trend?: number, unit?: string, subValue?: string }) => (
  <div className="space-y-1">
    <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">{label}</p>
    <div className="flex items-baseline gap-1.5">
      <span className="text-2xl font-black text-engineering-navy dark:text-slate-100 tracking-tighter tabular-nums">{value}</span>
      {unit && <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tight">{unit}</span>}
      {trend !== undefined && (
        <span className={cn("text-[10px] font-black ml-2 px-2 py-0.5 rounded-md", 
          trend > 0 ? "text-green-600 bg-green-50 dark:bg-green-950/20" : "text-red-600 bg-red-50 dark:bg-red-950/20")}>
          {trend > 0 ? "↑" : "↓"}{Math.abs(trend)}%
        </span>
      )}
    </div>
    {subValue && <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tight">{subValue}</p>}
  </div>
);

export const EngineeringCard = ({ 
  title, 
  subtitle, 
  children, 
  status, 
  variant = "cyan" 
}: { 
  title: string, 
  subtitle?: string, 
  children: React.ReactNode, 
  status?: string,
  variant?: "cyan" | "orange" | "navy" | "red"
}) => (
  <TechnicalGlass className="p-0 overflow-hidden">
    <div className="px-10 py-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/30 dark:bg-slate-900/30">
      <div className="space-y-1">
        <h3 className="text-[18px] font-black text-engineering-navy dark:text-slate-100 uppercase tracking-tight flex items-center gap-3">
          <div className={cn("w-1 h-4 rounded-full", 
            variant === "cyan" || variant === "navy" ? "bg-engineering-navy dark:bg-slate-300" : "bg-engineering-red")} />
          {title}
        </h3>
        {subtitle && <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-4">{subtitle}</p>}
      </div>
      {status && <StatusBadge status={status} variant={variant === 'cyan' || variant === 'navy' ? 'cyan' : 'orange'} />}
    </div>
    
    <div className="p-10 relative z-20">
      {children}
    </div>
  </TechnicalGlass>
);

export const TelemetryCard = ({ label, value, icon: Icon, color = "cyan" }: { label: string, value: string, icon: any, color?: "cyan" | "orange" | "red" | "navy" }) => (
  <div className="p-8 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center gap-6 group hover:shadow-premium transition-all duration-500 rounded-[2rem]">
    <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-105", 
      (color === "cyan" || color === "navy") ? "bg-blue-50 dark:bg-blue-950/20 text-engineering-navy dark:text-blue-300" : "bg-red-50 dark:bg-red-950/20 text-engineering-red dark:text-red-400"
    )}>
      <Icon size={28} strokeWidth={2.5} />
    </div>
    <div>
      <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">{label}</p>
      <p className="text-[22px] font-black text-engineering-navy dark:text-slate-100 tracking-tighter tabular-nums">{value}</p>
    </div>
  </div>
);
