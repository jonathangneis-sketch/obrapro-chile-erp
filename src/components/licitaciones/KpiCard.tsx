"use client";

import React from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  colorClass: string;
  trend?: { value: number; label: string };
  delay?: number;
}

export function KpiCard({
  title,
  value,
  sub,
  icon: Icon,
  colorClass,
  trend,
  delay = 0,
}: KpiCardProps) {
  // Extraemos un color base para el borde o ícono si se pasa, asumiendo un formato tailwind.
  // Pero para diseño premium, usaremos fondos muy sutiles y bordes finos.

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: "easeOut" }}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden",
        "bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5",
        "hover:border-[color-mix(in_srgb,var(--primary)_30%,transparent)] transition-colors duration-300",
        "shadow-sm hover:shadow-md cursor-default",
      )}
    >
      {/* Icon & Title row */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] truncate">
          {title}
        </h3>
        <div
          className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-transform duration-300 group-hover:scale-110",
            colorClass,
          )}
        >
          <Icon size={14} strokeWidth={2} />
        </div>
      </div>

      {/* Metric */}
      <div className="relative z-10 flex flex-col min-w-0">
        <div className="text-2xl @2xl:text-3xl font-black text-[var(--text-primary)] font-mono tracking-tight truncate">
          {value}
        </div>

        {sub && (
          <p className="text-[11px] font-medium text-[var(--text-muted)] mt-1.5 truncate">
            {sub}
          </p>
        )}

        {trend && (
          <div
            className={cn(
              "flex items-center gap-1 mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full w-fit",
              trend.value >= 0
                ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]"
                : "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]",
            )}
          >
            {trend.value >= 0 ? (
              <TrendingUp size={11} />
            ) : (
              <TrendingDown size={11} />
            )}
            {trend.label}
          </div>
        )}
      </div>

      {/* Decorative subtle accent line at bottom */}
      <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[var(--border-subtle)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    </motion.div>
  );
}
