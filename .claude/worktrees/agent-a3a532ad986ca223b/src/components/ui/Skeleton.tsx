"use client";

import { motion } from "framer-motion";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div 
      className={`bg-carbon-grey-lighter/50 animate-pulse rounded-xl ${className}`}
    />
  );
}

export function ProjectCardSkeleton() {
  return (
    <div className="bg-carbon-grey-light rounded-[2rem] p-7 border border-carbon-grey-lighter h-[300px] flex flex-col">
      <Skeleton className="w-20 h-6 mb-6 rounded-full" />
      <Skeleton className="w-full h-8 mb-3" />
      <Skeleton className="w-2/3 h-4 mb-8" />
      <div className="mt-auto pt-6 border-t border-carbon-grey-lighter">
        <Skeleton className="w-1/2 h-4 mb-4" />
        <div className="flex gap-2">
          <Skeleton className="w-12 h-5" />
          <Skeleton className="w-12 h-5" />
          <Skeleton className="w-12 h-5" />
        </div>
      </div>
    </div>
  );
}

export function MetricSkeleton() {
  return (
    <div className="bg-carbon-grey/50 p-4 rounded-2xl border border-white/5 flex items-center gap-4 w-40">
      <Skeleton className="w-10 h-10 rounded-xl" />
      <div className="space-y-2">
        <Skeleton className="w-12 h-2" />
        <Skeleton className="w-8 h-4" />
      </div>
    </div>
  );
}
