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
            "bg-[#050505] text-white border border-[#050505] hover:bg-gray-800": variant === "primary",
            "bg-white text-[#050505] border border-[#050505] hover:bg-gray-50": variant === "outline",
            "bg-transparent text-[#050505] hover:bg-gray-100": variant === "ghost",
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
