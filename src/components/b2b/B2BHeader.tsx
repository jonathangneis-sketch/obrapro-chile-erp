import React from "react";
import { cn } from "@/lib/utils";

interface B2BHeaderProps {
  title: string;
  subtitle?: string | React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function B2BHeader({ title, subtitle, children, className }: B2BHeaderProps) {
  return (
    <div className={cn("flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl @md:text-3xl font-mono font-black text-[var(--text-primary)] tracking-tight uppercase break-words">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[var(--text-muted)] text-[11px] mt-1 font-mono uppercase tracking-widest break-words">
            {subtitle}
          </p>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-3 @2xl:shrink-0">
          {children}
        </div>
      )}
    </div>
  );
}
