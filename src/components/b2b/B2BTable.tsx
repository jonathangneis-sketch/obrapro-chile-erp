import React from "react";
import { cn } from "@/lib/utils";

interface B2BTableProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTable({ children, className }: B2BTableProps) {
  return (
    <div className={cn("bg-[var(--bg-surface)] border border-[var(--text-primary)] overflow-hidden", className)}>
      {children}
    </div>
  );
}

interface B2BTableHeaderProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTableHeader({ children, className }: B2BTableHeaderProps) {
  return (
    <div
      className={cn(
        "hidden @5xl:grid grid-cols-12 gap-4 px-5 py-3 border-b border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]",
        className
      )}
    >
      {children}
    </div>
  );
}

interface B2BTableBodyProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTableBody({ children, className }: B2BTableBodyProps) {
  return (
    <div className={cn("divide-y divide-[var(--text-primary)]", className)}>
      {children}
    </div>
  );
}

interface B2BTableRowProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTableRow({ children, className }: B2BTableRowProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 p-4 grid-cols-12 @5xl:grid @5xl:gap-4 @5xl:px-5 @5xl:py-3.5 @5xl:items-center hover:bg-[var(--bg-elevated)] transition-colors group",
        className
      )}
    >
      {children}
    </div>
  );
}
