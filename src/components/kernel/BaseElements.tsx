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
    "bg-white border border-slate-100 rounded-3xl shadow-premium relative group transition-all duration-500 hover:shadow-2xl",
    className
  )}>
    <div className="relative z-20">
      {children}
    </div>
  </div>
);

export const StatusBadge = ({ status, variant = "neutral" }: { status: string, variant?: "cyan" | "orange" | "neutral" | "green" | "navy" | "red" }) => {
  const colors = {
    cyan: "bg-blue-50 text-engineering-navy border-blue-100 shadow-sm",
    navy: "bg-slate-100 text-engineering-navy border-slate-200 shadow-sm",
    orange: "bg-red-50 text-engineering-red border-red-100 shadow-sm",
    red: "bg-red-50 text-engineering-red border-red-100 shadow-sm",
    green: "bg-green-50 text-green-700 border-green-100 shadow-sm",
    neutral: "bg-slate-50 text-slate-500 border-slate-200"
  };

  return (
    <div className={cn(
      "px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] border transition-all duration-500",
      colors[variant as keyof typeof colors] || colors.neutral
    )}>
      <div className="flex items-center gap-2.5">
        <div className={cn("w-1.5 h-1.5 rounded-full", 
          variant === "cyan" ? "bg-engineering-navy" : 
          variant === "navy" ? "bg-engineering-navy" : 
          variant === "orange" ? "bg-engineering-red" :
          variant === "red" ? "bg-engineering-red" :
          variant === "green" ? "bg-green-600" :
          "bg-slate-400"
        )} />
        {status}
      </div>
    </div>
  );
};

export const HUDFrame = ({ children, title, className }: { children: React.ReactNode, title?: string, className?: string }) => (
  <div className={cn("bg-slate-50/50 p-8 rounded-3xl border border-slate-100 relative", className)}>
    {title && (
      <div className="absolute -top-3 left-8 px-4 bg-white border border-slate-100 rounded-full">
        <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">{title}</span>
      </div>
    )}
    {children}
  </div>
);

export const DataMetric = ({ label, value, trend, unit, subValue }: { label: string, value: string | number, trend?: number, unit?: string, subValue?: string }) => (
  <div className="space-y-1">
    <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">{label}</p>
    <div className="flex items-baseline gap-1.5">
      <span className="text-2xl font-black text-engineering-navy tracking-tighter tabular-nums">{value}</span>
      {unit && <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">{unit}</span>}
      {trend !== undefined && (
        <span className={cn("text-[10px] font-black ml-2 px-2 py-0.5 rounded-md", 
          trend > 0 ? "text-green-600 bg-green-50" : "text-red-600 bg-red-50")}>
          {trend > 0 ? "↑" : "↓"}{Math.abs(trend)}%
        </span>
      )}
    </div>
    {subValue && <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">{subValue}</p>}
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
    <div className="px-10 py-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
      <div className="space-y-1">
        <h3 className="text-[18px] font-black text-engineering-navy uppercase tracking-tight flex items-center gap-3">
          <div className={cn("w-1 h-4 rounded-full", 
            variant === "cyan" || variant === "navy" ? "bg-engineering-navy" : "bg-engineering-red")} />
          {title}
        </h3>
        {subtitle && <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] ml-4">{subtitle}</p>}
      </div>
      {status && <StatusBadge status={status} variant={variant === 'cyan' || variant === 'navy' ? 'cyan' : 'orange'} />}
    </div>
    
    <div className="p-10 relative z-20">
      {children}
    </div>
  </TechnicalGlass>
);

export const TelemetryCard = ({ label, value, icon: Icon, color = "cyan" }: { label: string, value: string, icon: any, color?: "cyan" | "orange" | "red" | "navy" }) => (
  <div className="p-8 bg-white rounded-[2rem] border border-slate-100 flex items-center gap-6 group hover:shadow-premium transition-all duration-500">
    <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-105", 
      (color === "cyan" || color === "navy") ? "bg-blue-50 text-engineering-navy" : "bg-red-50 text-engineering-red"
    )}>
      <Icon size={28} strokeWidth={2.5} />
    </div>
    <div>
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{label}</p>
      <p className="text-[22px] font-black text-engineering-navy tracking-tighter tabular-nums">{value}</p>
    </div>
  </div>
);
