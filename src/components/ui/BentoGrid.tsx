import React from "react";
import { cn } from "@/lib/utils";

export interface BentoGridProps {
  className?: string;
  children: React.ReactNode;
}

export function BentoGrid({ className, children }: BentoGridProps) {
  const hasGridCols = className?.includes('grid-cols-');
  
  return (
    <div
      className={cn(
        "grid gap-6 w-full min-w-0",
        !hasGridCols && "grid-cols-1 @3xl:grid-cols-3 @6xl:grid-cols-4",
        className
      )}
    >
      {children}
    </div>
  );
}

export interface BentoGridItemProps {
  className?: string;
  children: React.ReactNode;
  colSpan?: 1 | 2 | 3 | 4;
  rowSpan?: 1 | 2 | 3;
}

export function BentoGridItem({ className, children, colSpan = 1, rowSpan = 1 }: BentoGridItemProps) {
  const colSpanClasses = {
    1: "",
    2: "@3xl:col-span-2",
    3: "@3xl:col-span-3",
    4: "@3xl:col-span-3 @6xl:col-span-4",
  };

  const rowSpanClasses = {
    1: "row-span-1",
    2: "row-span-2",
    3: "row-span-3",
  };

  return (
    <div
      className={cn(
        "col-span-1 min-w-0", // default fallback for mobile
        colSpanClasses[colSpan],
        rowSpanClasses[rowSpan],
        className
      )}
    >
      {children}
    </div>
  );
}
