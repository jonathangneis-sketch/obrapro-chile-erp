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
  disabled?: boolean;
  disabledReason?: string;
}

export interface PremiumModuleCardProps {
  title: string;
  icon?: React.ReactNode;
  themeColor?: string; // Mantengo prop para compatibilidad, pero uso diseño unificado
  links: ModuleLinkItem[];
}

export function PremiumModuleCard({ title, icon, links }: PremiumModuleCardProps) {
  // Una tarjeta sin enlaces (p. ej. todos ocultos por rol) no se dibuja vacía.
  if (links.length === 0) return null;
  return (
    <div 
      className="flex flex-col h-full group/card transition-colors duration-300"
      style={{ 
        background: "var(--bg-base)",
        border: "1px solid var(--border-default)" 
      }}
    >
      {/* Header Brutalista */}
      <div 
        className="p-4 flex items-center gap-3 transition-colors duration-300"
        style={{
          borderBottom: "1px solid var(--border-default)",
          background: "var(--bg-elevated)"
        }}
      >
        {icon && (
          <div 
            className="w-8 h-8 rounded-none flex items-center justify-center shrink-0"
            style={{
              border: "1px solid var(--border-default)",
              background: "var(--bg-base)",
              color: "var(--text-primary)"
            }}
          >
            {icon}
          </div>
        )}
        <h2 
          className="text-sm font-mono font-bold tracking-widest uppercase leading-none truncate flex-1"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </h2>
      </div>

      {/* Cuerpo / Enlaces */}
      <div className="flex flex-col flex-grow" style={{ background: "var(--bg-base)" }}>
        {links.map((link, i) => {
          const commonClasses = "group/link flex items-center justify-between p-4 transition-colors duration-200 cursor-pointer border-b last:border-b-0";
          
          const InnerContent = (
            <>
              <div className="flex items-center gap-4 min-w-0 flex-1">
                {link.icon && (
                  <span className="transition-colors duration-200 shrink-0" style={{ color: "inherit" }}>
                    {link.icon}
                  </span>
                )}
                <span className="text-[13px] font-mono font-bold uppercase tracking-tight transition-colors duration-200 truncate" style={{ color: "inherit" }} title={link.label}>
                  {link.label}
                </span>
              </div>
  
              <div className="flex items-center gap-3 shrink-0 ml-2">
                {link.badge && (
                  <span 
                    className="px-2 py-0.5 text-[10.5px] font-mono font-black uppercase tracking-widest transition-colors duration-200 group-hover/link:bg-[var(--primary)] group-hover/link:border-[var(--primary)] group-hover/link:text-[var(--bg-surface)] shrink-0"
                    style={{
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border-default)",
                      color: "var(--text-primary)"
                    }}
                  >
                    {link.badge}
                  </span>
                )}
                
                <div className="transition-colors duration-200 shrink-0" style={{ color: "inherit" }}>
                  <ChevronRight size={16} strokeWidth={2.5} />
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
                className={cn(commonClasses, "opacity-50 cursor-not-allowed pointer-events-none")}
                style={{ 
                  borderColor: "var(--border-default)",
                  color: "var(--text-primary)"
                }}
              >
                {link.icon && (
                  <span className="mr-4" style={{ color: "var(--text-primary)" }}>
                    {link.icon}
                  </span>
                )}
                <span className="flex-1 text-[13px] font-mono font-bold uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
                  {link.label}
                </span>
              </div>
            );
          }

          if (link.href && !link.onClick) {
            return (
              <Link 
                key={i} 
                href={link.href} 
                className={cn(
                  commonClasses, 
                  "hover:!bg-[var(--text-primary)] hover:!text-[var(--bg-surface)]"
                )}
                style={{ 
                  borderColor: "var(--border-default)",
                  color: "var(--text-primary)"
                }}
              >
                {InnerContent}
              </Link>
            );
          }

          return (
            <div 
              key={i} 
              className={cn(
                commonClasses, 
                "hover:!bg-[var(--text-primary)] hover:!text-[var(--bg-surface)]"
              )} 
              onClick={link.onClick}
              style={{ 
                borderColor: "var(--border-default)",
                color: "var(--text-primary)"
              }}
            >
              {InnerContent}
            </div>
          );
        })}
      </div>
    </div>
  );
}
