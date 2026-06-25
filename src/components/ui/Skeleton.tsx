"use client";

import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div 
      className={cn("bg-zinc-800 animate-pulse rounded-md", className)}
    />
  );
}

export function ProjectCardSkeleton() {
  return (
    <div className="bg-zinc-900 rounded-[2rem] p-7 border border-zinc-800 h-[300px] flex flex-col">
      <Skeleton className="w-20 h-6 mb-6 rounded-full" />
      <Skeleton className="w-full h-8 mb-3" />
      <Skeleton className="w-2/3 h-4 mb-8" />
      <div className="mt-auto pt-6 border-t border-zinc-800">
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
    <div className="bg-zinc-900 p-4 rounded-md border border-zinc-800 flex items-center gap-4 w-40">
      <Skeleton className="w-10 h-10 rounded-md" />
      <div className="space-y-2 flex-1">
        <Skeleton className="w-12 h-2" />
        <Skeleton className="w-full h-4" />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-12 pb-20 p-4 md:p-8">
      <div className="flex gap-4">
        <Skeleton className="w-1/4 h-32 rounded-[2rem]" />
        <Skeleton className="w-1/4 h-32 rounded-[2rem]" />
        <Skeleton className="w-1/4 h-32 rounded-[2rem]" />
        <Skeleton className="w-1/4 h-32 rounded-[2rem]" />
      </div>
      <div className="space-y-4">
        <Skeleton className="w-1/3 h-8" />
        <Skeleton className="w-full h-[500px] rounded-[2rem]" />
      </div>
    </div>
  );
}
