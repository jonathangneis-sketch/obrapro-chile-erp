import React from "react";
import { cn } from "@/lib/utils";

interface B2BInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ElementType;
}

export const B2BInput = React.forwardRef<HTMLInputElement, B2BInputProps>(
  ({ className, icon: Icon, ...props }, ref) => {
    return (
      <div className="relative w-full">
        {Icon && (
          <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-primary)]" size={14} />
        )}
        <input
          ref={ref}
          className={cn(
            "w-full py-2.5 text-[14px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase rounded-lg",
            Icon ? "pl-9 pr-4" : "px-4",
            className
          )}
          {...props}
        />
      </div>
    );
  }
);
B2BInput.displayName = "B2BInput";

interface B2BSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  icon?: React.ElementType;
}

export const B2BSelect = React.forwardRef<HTMLSelectElement, B2BSelectProps>(
  ({ className, icon: Icon, children, ...props }, ref) => {
    return (
      <div className="relative w-full">
        {Icon && (
          <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-primary)] pointer-events-none" size={14} />
        )}
        <select
          ref={ref}
          className={cn(
            "w-full appearance-none py-2.5 text-[14px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase rounded-lg",
            Icon ? "pl-9 pr-8" : "pl-3 pr-8",
            className
          )}
          {...props}
        >
          {children}
        </select>
        {/* Dropdown Chevron */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-primary)] pointer-events-none"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    );
  }
);
B2BSelect.displayName = "B2BSelect";
