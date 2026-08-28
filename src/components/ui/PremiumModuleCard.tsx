"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ModuleLinkItem {
  icon?: React.ReactNode;
  label: string;
  href?: string;
  badge?: string;
  onClick?: () => void;
  /**
   * Acción que todavía no existe. Se muestra atenuada y no navega ni ejecuta
   * nada, con el motivo en el `title`.
   *
   * Existe porque la alternativa que se venía usando era peor: dejar el enlace
   * activo con un `onClick` que solo mostraba un mensaje de éxito. Un control
   * deshabilitado y explicado es honesto; uno que confirma algo que no ocurrió
   * hace que el usuario dé por hecho un trámite que nunca pasó.
   */
  disabled?: boolean;
  disabledReason?: string;
}

export interface PremiumModuleCardProps {
  title: string;
  icon?: React.ReactNode;
  themeColor: "blue" | "green" | "orange" | "gray" | "red" | "indigo" | "teal" | "amber" | "violet" | "rose";
  links: ModuleLinkItem[];
}

const THEMES = {
  blue: {
    gradient: "from-blue-500 to-indigo-600",
    iconColor: "text-blue-500",
    iconBg: "bg-blue-500/10",
    badgeBg: "bg-blue-500/10 text-blue-600 border border-blue-500/20",
  },
  green: {
    gradient: "from-emerald-400 to-teal-500",
    iconColor: "text-emerald-500",
    iconBg: "bg-emerald-500/10",
    badgeBg: "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
  },
  orange: {
    gradient: "from-orange-400 to-rose-500",
    iconColor: "text-orange-500",
    iconBg: "bg-orange-500/10",
    badgeBg: "bg-orange-500/10 text-orange-600 border border-orange-500/20",
  },
  gray: {
    gradient: "from-zinc-500 to-slate-600",
    iconColor: "text-zinc-500",
    iconBg: "bg-zinc-500/10",
    badgeBg: "bg-zinc-500/10 text-zinc-600 border border-zinc-500/20",
  },
  red: {
    gradient: "from-rose-500 to-red-600",
    iconColor: "text-rose-500",
    iconBg: "bg-rose-500/10",
    badgeBg: "bg-rose-500/10 text-rose-600 border border-rose-500/20",
  },
  indigo: {
    gradient: "from-indigo-500 to-violet-600",
    iconColor: "text-indigo-500",
    iconBg: "bg-indigo-500/10",
    badgeBg: "bg-indigo-500/10 text-indigo-600 border border-indigo-500/20",
  },
  teal: {
    gradient: "from-teal-400 to-cyan-500",
    iconColor: "text-teal-500",
    iconBg: "bg-teal-500/10",
    badgeBg: "bg-teal-500/10 text-teal-600 border border-teal-500/20",
  },
  amber: {
    gradient: "from-amber-400 to-orange-500",
    iconColor: "text-amber-500",
    iconBg: "bg-amber-500/10",
    badgeBg: "bg-amber-500/10 text-amber-600 border border-amber-500/20",
  },
  violet: {
    gradient: "from-violet-500 to-fuchsia-600",
    iconColor: "text-violet-500",
    iconBg: "bg-violet-500/10",
    badgeBg: "bg-violet-500/10 text-violet-600 border border-violet-500/20",
  },
  rose: {
    gradient: "from-rose-400 to-pink-600",
    iconColor: "text-rose-500",
    iconBg: "bg-rose-500/10",
    badgeBg: "bg-rose-500/10 text-rose-600 border border-rose-500/20",
  }
};

export function PremiumModuleCard({ title, icon, themeColor, links }: PremiumModuleCardProps) {
  const t = THEMES[themeColor] || THEMES.gray;

  return (
    // Outer Shell (Double-Bezel architecture)
    <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm hover:shadow-xl transition-shadow duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group/card">
      {/* Inner Core */}
      <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] h-full flex flex-col border border-black/[0.03] dark:border-white/[0.02]">
        
        {/* Header con gradiente premium */}
        <div className={cn("p-6 flex items-center gap-4 bg-gradient-to-br relative overflow-hidden", t.gradient)}>
          {/* Subtle noise/glow overlay */}
          <div className="absolute inset-0 bg-white/10 dark:bg-black/10 mix-blend-overlay" />
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 blur-3xl rounded-full translate-x-10 -translate-y-10" />
          
          {icon && (
            <div className="relative z-10 bg-white/20 dark:bg-black/20 p-2.5 rounded-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-md text-white">
              {icon}
            </div>
          )}
          <h2 className="relative z-10 text-xl font-bold tracking-tight text-white drop-shadow-sm">
            {title}
          </h2>
        </div>

        {/* Cuerpo / Enlaces */}
        <div className="p-4 flex flex-col gap-2 bg-zinc-50/50 dark:bg-zinc-900/50 flex-grow">
          {links.map((link, i) => {
            const commonClasses = "group/link flex items-center justify-between p-3.5 bg-white dark:bg-zinc-800 rounded-xl border border-transparent hover:border-black/[0.05] dark:hover:border-white/[0.05] hover:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-[0.98] cursor-pointer active:scale-[0.96]";
            
            const InnerContent = (
              <>
                <div className="flex items-center gap-3">
                  {link.icon && (
                    <span className={cn("p-2 rounded-lg transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover/link:scale-110", t.iconColor, t.iconBg)}>
                      {link.icon}
                    </span>
                  )}
                  <span className="text-[13px] font-bold text-zinc-800 dark:text-zinc-200 tracking-tight">
                    {link.label}
                  </span>
                </div>
    
                <div className="flex items-center gap-3">
                  {link.badge && (
                    <span className={cn("px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider", t.badgeBg)}>
                      {link.badge}
                    </span>
                  )}
                  
                  {/* Button-in-Button Trailing Arrow Architecture */}
                  <div className="w-7 h-7 rounded-full bg-zinc-100 dark:bg-zinc-700 flex items-center justify-center opacity-0 -translate-x-2 group-hover/link:opacity-100 group-hover/link:translate-x-0 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]">
                    <ChevronRight size={14} className="text-zinc-600 dark:text-zinc-300" strokeWidth={3} />
                  </div>
                </div>
              </>
            );

            if (link.disabled) {
              return (
                <div
                  key={i}
                  title={link.disabledReason ?? "Todavía no disponible"}
                  aria-disabled="true"
                  className={commonClasses + " opacity-50 cursor-not-allowed pointer-events-none"}
                >
                  {link.icon}
                  <span className="flex-1">{link.label}</span>
                </div>
              );
            }
            if (link.href && !link.onClick) {
              return (
                <Link key={i} href={link.href} className={commonClasses}>
                  {InnerContent}
                </Link>
              );
            }

            return (
              <div key={i} className={commonClasses} onClick={link.onClick}>
                {InnerContent}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
