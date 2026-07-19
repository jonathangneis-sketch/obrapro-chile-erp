"use client";

import React, { useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

// ── CyberCard — Tarjeta Enterprise con glow mouse-tracking ────────────────

interface CyberCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  glowColor?: string; // CSS color, default: var(--primary-glow)
  onClick?: () => void;
  as?: "div" | "button" | "a";
  href?: string;
}

export function CyberCard({
  children,
  className,
  style,
  glowColor,
  onClick,
  as: Tag = "div",
}: CyberCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!cardRef.current || !glowRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      glowRef.current.style.background = `radial-gradient(300px circle at ${x}px ${y}px, ${glowColor ?? "var(--primary-glow)"}, transparent 70%)`;
    },
    [glowColor],
  );

  const handleMouseLeave = useCallback(() => {
    if (glowRef.current) glowRef.current.style.background = "transparent";
  }, []);

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={cn(
        "kpi-card relative overflow-auto",
        onClick && "cursor-pointer",
        className,
      )}
      style={style}
    >
      {/* Mouse glow layer */}
      <div
        ref={glowRef}
        className="absolute inset-0 pointer-events-none transition-all duration-300 opacity-50"
        style={{ background: "transparent" }}
      />
      {/* Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}

// ── KpiCard — Variante específica para métricas ───────────────────────────

interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ElementType;
  iconColor?: string;
  iconBg?: string;
  trend?: "up" | "down" | "neutral";
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  iconColor,
  iconBg,
  trend,
  loading,
  onClick,
  className,
}: KpiCardProps) {
  return (
    <CyberCard onClick={onClick} className={cn("p-5", className)}>
      <div className="flex items-start gap-4">
        {Icon && (
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{
              background: iconBg ?? "var(--primary-muted)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <Icon size={18} style={{ color: iconColor ?? "var(--primary)" }} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p
            className="text-[9px] font-black uppercase tracking-[0.15em] mb-1"
            style={{
              color: "var(--text-muted)",
              fontFamily: "Inter, sans-serif",
            }}
          >
            {label}
          </p>
          {loading ? (
            <div
              className="h-7 w-16 rounded animate-pulse"
              style={{ background: "var(--bg-elevated)" }}
            />
          ) : (
            <p
              className="text-2xl font-black leading-none"
              style={{
                color: "var(--text-primary)",
                fontFamily: "Sora, sans-serif",
                letterSpacing: "-0.03em",
              }}
            >
              {value}
            </p>
          )}
          {sub && (
            <p
              className="text-[10px] mt-1 truncate"
              style={{
                color: "var(--text-muted)",
                fontFamily: "Inter, sans-serif",
              }}
            >
              {sub}
            </p>
          )}
        </div>
        {trend && (
          <div
            className="text-[9px] font-black px-2 py-1 rounded-md"
            style={{
              background:
                trend === "up"
                  ? "rgba(34,197,94,0.12)"
                  : trend === "down"
                    ? "rgba(239,68,68,0.12)"
                    : "var(--bg-subtle)",
              color:
                trend === "up"
                  ? "#22c55e"
                  : trend === "down"
                    ? "#ef4444"
                    : "var(--text-muted)",
            }}
          >
            {trend === "up" ? "↑" : trend === "down" ? "↓" : "—"}
          </div>
        )}
      </div>
    </CyberCard>
  );
}

// ── StatusCard — Para auditoría normativa ─────────────────────────────────

interface StatusCardProps {
  title: string;
  status: "pass" | "warning" | "fail" | "pending";
  value?: string;
  detail?: string;
  className?: string;
}

const STATUS_CONFIG = {
  pass: {
    color: "#22c55e",
    bg: "rgba(34,197,94,0.10)",
    border: "rgba(34,197,94,0.20)",
    label: "CUMPLE",
    dot: "#22c55e",
  },
  warning: {
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.10)",
    border: "rgba(245,158,11,0.20)",
    label: "ALERTA",
    dot: "#f59e0b",
  },
  fail: {
    color: "#ef4444",
    bg: "rgba(239,68,68,0.10)",
    border: "rgba(239,68,68,0.20)",
    label: "FALLA",
    dot: "#ef4444",
  },
  pending: {
    color: "#94a3b8",
    bg: "rgba(148,163,184,0.08)",
    border: "rgba(148,163,184,0.15)",
    label: "PENDIENTE",
    dot: "#94a3b8",
  },
};

export function StatusCard({
  title,
  status,
  value,
  detail,
  className,
}: StatusCardProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <CyberCard glowColor={cfg.bg} className={cn("p-4", className)}>
      <div className="flex items-center justify-between mb-2">
        <p
          className="text-[10px] font-bold uppercase tracking-wider truncate"
          style={{
            color: "var(--text-secondary)",
            fontFamily: "Inter, sans-serif",
          }}
        >
          {title}
        </p>
        <span
          className="text-[8px] font-black px-2 py-0.5 rounded-full flex items-center gap-1.5 flex-shrink-0 ml-2"
          style={{
            background: cfg.bg,
            color: cfg.color,
            border: `1px solid ${cfg.border}`,
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full inline-block animate-pulse"
            style={{ background: cfg.dot }}
          />
          {cfg.label}
        </span>
      </div>
      {value && (
        <p
          className="text-xl font-black"
          style={{ color: cfg.color, fontFamily: "Sora, sans-serif" }}
        >
          {value}
        </p>
      )}
      {detail && (
        <p
          className="text-[10px] mt-1"
          style={{
            color: "var(--text-muted)",
            fontFamily: "Inter, sans-serif",
          }}
        >
          {detail}
        </p>
      )}
    </CyberCard>
  );
}
