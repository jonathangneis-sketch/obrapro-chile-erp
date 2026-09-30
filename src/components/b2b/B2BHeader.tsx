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
    <div className={cn("flex flex-col sm:flex-row sm:items-center justify-between gap-4", className)}>
      <div>
        <h1 className="text-3xl font-mono font-black text-[var(--text-primary)] tracking-tight uppercase">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[var(--text-muted)] text-[11px] mt-1 font-mono uppercase tracking-widest">
            {subtitle}
          </p>
        )}
      </div>
      {children && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {children}
        </div>
      )}
    </div>
  );
}
