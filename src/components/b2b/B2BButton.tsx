import React from "react";
import { cn } from "@/lib/utils";

interface B2BButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost";
  icon?: React.ElementType;
}

export const B2BButton = React.forwardRef<HTMLButtonElement, B2BButtonProps>(
  ({ className, variant = "primary", icon: Icon, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "flex items-center justify-center gap-2 px-4 py-2 text-[10px] font-mono font-bold uppercase tracking-widest transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
          {
            "bg-[var(--text-primary)] text-[var(--bg-surface)] border border-[var(--text-primary)] hover:bg-[var(--text-primary)]": variant === "primary",
            "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--text-primary)] hover:bg-[var(--bg-elevated)]": variant === "outline",
            "bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-base)]": variant === "ghost",
          },
          className
        )}
        {...props}
      >
        {Icon && <Icon size={14} />}
        {children}
      </button>
    );
  }
);
B2BButton.displayName = "B2BButton";
