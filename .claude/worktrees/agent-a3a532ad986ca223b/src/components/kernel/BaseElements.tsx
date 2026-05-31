"use client";

import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

// ─── Design Tokens ─────────────────────────────────────────────────────────────
const T = {
  navy:    "#1B365D",
  navyMid: "#2a4f8a",
  red:     "#E20613",
  redBg:   "#fff5f5",
  border:  "#e8edf5",
  borderStrong: "#c8d4e8",
  bg:      "#f8fafd",
  bgCard:  "#ffffff",
  text:    "#111827",
  textSub: "#374151",
  textMid: "#6b7280",
  textFaint: "#9ca3af",
} as const;

// ─── TechnicalGlass ────────────────────────────────────────────────────────────
// Premium card container — clean white, subtle shadow, crisp border
interface BaseProps {
  children: React.ReactNode;
  className?: string;
}

export const TechnicalGlass = ({ children, className }: BaseProps) => (
  <div
    className={cn(className)}
    style={{
      background: T.bgCard,
      border: `1px solid ${T.border}`,
      borderRadius: 16,
      boxShadow: "0 1px 4px rgba(27,54,93,0.06), 0 4px 16px rgba(27,54,93,0.04)",
      position: "relative",
      transition: "box-shadow 0.2s ease",
    }}
  >
    {children}
  </div>
);

// ─── StatusBadge ───────────────────────────────────────────────────────────────
// Unified pill badge for statuses
const BADGE_VARIANTS = {
  navy:    { bg: "#eff6ff", border: "#bfdbfe", text: "#1e40af", dot: "#3b82f6" },
  red:     { bg: "#fff1f2", border: "#fecdd3", text: "#be123c", dot: "#f43f5e" },
  orange:  { bg: "#fff7ed", border: "#fed7aa", text: "#c2410c", dot: "#f97316" },
  green:   { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", dot: "#22c55e" },
  cyan:    { bg: "#ecfeff", border: "#a5f3fc", text: "#0e7490", dot: "#06b6d4" },
  neutral: { bg: "#f8fafc", border: "#e2e8f0", text: "#475569", dot: "#94a3b8" },
} as const;

export const StatusBadge = ({
  status,
  variant = "neutral",
}: {
  status: string;
  variant?: keyof typeof BADGE_VARIANTS;
}) => {
  const v = BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.neutral;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 12px",
        borderRadius: 999,
        background: v.bg,
        border: `1px solid ${v.border}`,
        fontSize: 10,
        fontWeight: 700,
        color: v.text,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: v.dot,
          display: "inline-block",
          flexShrink: 0,
        }}
      />
      {status}
    </div>
  );
};

// ─── HUDFrame ──────────────────────────────────────────────────────────────────
// Subtle inset container for key figures, with floating label
export const HUDFrame = ({
  children,
  title,
  className,
}: {
  children: React.ReactNode;
  title?: string;
  className?: string;
}) => (
  <div
    className={className}
    style={{
      background: T.bg,
      border: `1px solid ${T.border}`,
      borderRadius: 12,
      padding: "20px 18px 16px",
      position: "relative",
    }}
  >
    {title && (
      <span
        style={{
          position: "absolute",
          top: -10,
          left: 14,
          background: T.bgCard,
          border: `1px solid ${T.border}`,
          borderRadius: 20,
          padding: "2px 10px",
          fontSize: 9,
          fontWeight: 700,
          color: T.textMid,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
        }}
      >
        {title}
      </span>
    )}
    {children}
  </div>
);

// ─── DataMetric ────────────────────────────────────────────────────────────────
// Big number + trend chip
export const DataMetric = ({
  label,
  value,
  trend,
  unit,
  subValue,
}: {
  label: string;
  value: string | number;
  trend?: number;
  unit?: string;
  subValue?: string;
}) => {
  const TrendIcon =
    trend === undefined ? null : trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;
  const trendColor =
    trend === undefined ? "" : trend > 0 ? "#16a34a" : trend < 0 ? "#dc2626" : T.textMid;
  const trendBg =
    trend === undefined ? "" : trend > 0 ? "#f0fdf4" : trend < 0 ? "#fef2f2" : T.bg;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <p
        style={{
          fontSize: 10,
          fontWeight: 700,
          color: T.textMid,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
        }}
      >
        {label}
      </p>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <span
          style={{
            fontSize: 28,
            fontWeight: 900,
            color: T.navy,
            letterSpacing: "-0.03em",
            lineHeight: 1,
          }}
        >
          {value}
        </span>
        {unit && (
          <span style={{ fontSize: 11, fontWeight: 600, color: T.textMid, letterSpacing: "0.06em" }}>
            {unit}
          </span>
        )}
        {TrendIcon && trend !== undefined && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              padding: "2px 8px",
              borderRadius: 6,
              background: trendBg,
              color: trendColor,
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            <TrendIcon size={11} />
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      {subValue && (
        <p style={{ fontSize: 10, color: T.textFaint, fontWeight: 500 }}>{subValue}</p>
      )}
    </div>
  );
};

// ─── EngineeringCard ───────────────────────────────────────────────────────────
// Premium card with header stripe (navy or red), status badge, and content slot
const CARD_STRIPE = {
  navy:   { stripe: T.navy,    headerBg: "#f0f4fb", titleColor: T.navy },
  red:    { stripe: T.red,     headerBg: "#fff5f5", titleColor: T.red  },
  cyan:   { stripe: "#0e7490", headerBg: "#ecfeff", titleColor: "#0e7490" },
  orange: { stripe: "#c2410c", headerBg: "#fff7ed", titleColor: "#c2410c" },
};

export const EngineeringCard = ({
  title,
  subtitle,
  children,
  status,
  variant = "navy",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  status?: string;
  variant?: "cyan" | "orange" | "navy" | "red";
}) => {
  const s = CARD_STRIPE[variant] ?? CARD_STRIPE.navy;
  const badgeVariant: "navy" | "red" | "orange" | "cyan" | "neutral" =
    variant === "navy" ? "navy" : variant === "red" || variant === "orange" ? "orange" : "cyan";

  return (
    <div
      style={{
        background: T.bgCard,
        border: `1px solid ${T.border}`,
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: "0 1px 4px rgba(27,54,93,0.06), 0 4px 16px rgba(27,54,93,0.04)",
        transition: "box-shadow 0.25s ease, transform 0.2s ease",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow =
          "0 4px 20px rgba(27,54,93,0.12), 0 8px 32px rgba(27,54,93,0.06)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow =
          "0 1px 4px rgba(27,54,93,0.06), 0 4px 16px rgba(27,54,93,0.04)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
      }}
    >
      {/* Top accent stripe */}
      <div style={{ height: 3, background: s.stripe }} />

      {/* Header */}
      <div
        style={{
          padding: "16px 20px",
          borderBottom: `1px solid ${T.border}`,
          background: s.headerBg,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
        }}
      >
        <div>
          <h3
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: s.titleColor,
              letterSpacing: "-0.01em",
              lineHeight: 1.2,
            }}
          >
            {title}
          </h3>
          {subtitle && (
            <p
              style={{
                fontSize: 10,
                fontWeight: 500,
                color: T.textMid,
                marginTop: 3,
                letterSpacing: "0.04em",
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
        {status && <StatusBadge status={status} variant={badgeVariant} />}
      </div>

      {/* Body */}
      <div style={{ padding: "20px" }}>{children}</div>
    </div>
  );
};

// ─── TelemetryCard ─────────────────────────────────────────────────────────────
// KPI card with icon, label and big value
const TELEMETRY_COLORS = {
  navy:   { iconBg: "#eff6ff", iconColor: T.navy  },
  red:    { iconBg: "#fff1f2", iconColor: T.red   },
  orange: { iconBg: "#fff7ed", iconColor: "#c2410c" },
  cyan:   { iconBg: "#ecfeff", iconColor: "#0e7490" },
};

export const TelemetryCard = ({
  label,
  value,
  icon: Icon,
  color = "navy",
  delta,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color?: "cyan" | "orange" | "red" | "navy";
  delta?: string;
}) => {
  const c = TELEMETRY_COLORS[color] ?? TELEMETRY_COLORS.navy;
  return (
    <div
      style={{
        background: T.bgCard,
        border: `1px solid ${T.border}`,
        borderRadius: 14,
        padding: "18px 20px",
        display: "flex",
        alignItems: "center",
        gap: 16,
        boxShadow: "0 1px 4px rgba(27,54,93,0.05)",
        transition: "box-shadow 0.2s, transform 0.2s",
        cursor: "default",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 16px rgba(27,54,93,0.10)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-1px)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 1px 4px rgba(27,54,93,0.05)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          background: c.iconBg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={22} color={c.iconColor} strokeWidth={2} />
      </div>
      <div>
        <p
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: T.textMid,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            marginBottom: 4,
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: T.navy,
            letterSpacing: "-0.02em",
            lineHeight: 1,
          }}
        >
          {value}
        </p>
        {delta && (
          <p style={{ fontSize: 10, color: T.textFaint, marginTop: 2 }}>{delta}</p>
        )}
      </div>
    </div>
  );
};
