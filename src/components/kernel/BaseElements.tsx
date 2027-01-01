"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

// ─── Design Tokens ─────────────────────────────────────────────────────────────
const T = {
  navy: "var(--text-primary)",
  navyMid: "var(--text-secondary)",
  red: "var(--status-error)",
  redBg: "color-mix(in srgb, var(--status-error) 8%, transparent)",
  border: "var(--border-subtle)",
  borderStrong: "var(--border-default)",
  bg: "var(--bg-elevated)",
  bgCard: "var(--bg-surface)",
  text: "var(--text-primary)",
  textSub: "var(--text-secondary)",
  textMid: "var(--text-muted)",
  textFaint: "var(--text-muted)",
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
      boxShadow: "none",
      position: "relative",
      transition: "box-shadow 0.2s ease",
    }}
  >
    {children}
  </div>
);

// ─── StatusBadge ───────────────────────────────────────────────────────────────
// Etiqueta de estado: cápsula de tono suave, sin borde, 12 px en su forma natural
// (estilo sereno, 30-dic-2026). Antes: borde, 10 px y mayúsculas espaciadas.
const BADGE_VARIANTS = {
  navy: {
    bg: "color-mix(in srgb, var(--status-info) 10%, transparent)",
    border: "color-mix(in srgb, var(--status-info) 30%, transparent)",
    text: "var(--status-info)",
    dot: "var(--status-info)",
  },
  red: {
    bg: "color-mix(in srgb, var(--status-error) 10%, transparent)",
    border: "color-mix(in srgb, var(--status-error) 30%, transparent)",
    text: "var(--status-error)",
    dot: "var(--status-error)",
  },
  orange: {
    bg: "color-mix(in srgb, var(--primary) 12%, transparent)",
    border: "color-mix(in srgb, var(--primary) 35%, transparent)",
    text: "var(--primary)",
    dot: "var(--primary)",
  },
  green: {
    bg: "color-mix(in srgb, var(--status-success) 10%, transparent)",
    border: "color-mix(in srgb, var(--status-success) 30%, transparent)",
    text: "var(--status-success)",
    dot: "var(--status-success)",
  },
  cyan: {
    bg: "color-mix(in srgb, var(--accent) 12%, transparent)",
    border: "color-mix(in srgb, var(--accent) 30%, transparent)",
    text: "var(--accent)",
    dot: "var(--accent)",
  },
  neutral: {
    bg: "var(--bg-relleno)",
    border: "var(--border-default)",
    text: "var(--text-secondary)",
    dot: "var(--text-muted)",
  },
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
        gap: 8,
        padding: "3.0px 8px",
        borderRadius: 999,
        background: v.bg,
        border: "1px solid transparent",
        fontSize: "var(--tipo-caption)",
        fontWeight: 500,
        color: v.text,
        lineHeight: 1.4,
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
      padding: "24px 16px 16px",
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
          padding: "2.0px 8px",
          fontSize: "var(--tipo-caption)",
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
    trend === undefined
      ? null
      : trend > 0
        ? TrendingUp
        : trend < 0
          ? TrendingDown
          : Minus;
  const trendColor =
    trend === undefined
      ? ""
      : trend > 0
        ? "var(--status-success)"
        : trend < 0
          ? "var(--status-error)"
          : T.textMid;
  const trendBg =
    trend === undefined
      ? ""
      : trend > 0
        ? "color-mix(in srgb, var(--status-success) 10%, transparent)"
        : trend < 0
          ? "color-mix(in srgb, var(--status-error) 10%, transparent)"
          : T.bg;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <p
        style={{
          fontSize: "var(--tipo-caption)",
          fontWeight: 700,
          color: T.textMid,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
        }}
      >
        {label}
      </p>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontSize: "var(--tipo-titulo)",
            fontWeight: 900,
            color: T.navy,
            letterSpacing: "-0.03em",
            lineHeight: 1,
          }}
        >
          {value}
        </span>
        {unit && (
          <span
            style={{
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              color: T.textMid,
              letterSpacing: "0.06em",
            }}
          >
            {unit}
          </span>
        )}
        {TrendIcon && trend !== undefined && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "2.0px 8px",
              borderRadius: 6,
              background: trendBg,
              color: trendColor,
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
            }}
          >
            <TrendIcon size={11} />
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      {subValue && (
        <p style={{ fontSize: "var(--tipo-caption)", color: T.textFaint, fontWeight: 500 }}>
          {subValue}
        </p>
      )}
    </div>
  );
};

// ─── EngineeringCard ───────────────────────────────────────────────────────────
// Premium card with header stripe (navy or red), status badge, and content slot
const CARD_STRIPE = {
  navy: { stripe: T.navy, headerBg: "var(--bg-elevated)", titleColor: T.navy },
  red: {
    stripe: T.red,
    headerBg: "color-mix(in srgb, var(--status-error) 8%, transparent)",
    titleColor: T.red,
  },
  cyan: {
    stripe: "var(--accent)",
    headerBg: "var(--bg-elevated)",
    titleColor: "var(--text-primary)",
  },
  orange: {
    stripe: "var(--primary)",
    headerBg: "color-mix(in srgb, var(--primary) 8%, transparent)",
    titleColor: "var(--primary)",
  },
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
    variant === "navy"
      ? "navy"
      : variant === "red" || variant === "orange"
        ? "orange"
        : "cyan";

  return (
    <div
      style={{
        background: T.bgCard,
        border: `1px solid ${T.border}`,
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: "none",
        transition: "box-shadow 0.25s ease, transform 0.2s ease",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
        (e.currentTarget as HTMLDivElement).style.transform =
          "translateY(0)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
      }}
    >
      {/* Top accent stripe */}
      <div style={{ height: 3, background: s.stripe }} />

      {/* Header */}
      <div
        style={{
          padding: "16px 24px",
          borderBottom: `1px solid ${T.border}`,
          background: s.headerBg,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 16,
        }}
      >
        <div>
          <h3
            style={{
              fontSize: "var(--tipo-cuerpo)",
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
                fontSize: "var(--tipo-caption)",
                fontWeight: 500,
                color: T.textMid,
                marginTop: 3.0,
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
      <div style={{ padding: "24px" }}>{children}</div>
    </div>
  );
};

// ─── TelemetryCard ─────────────────────────────────────────────────────────────
// KPI card with icon, label and big value
const TELEMETRY_COLORS = {
  navy: { iconBg: "var(--bg-elevated)", iconColor: T.navy },
  red: {
    iconBg: "color-mix(in srgb, var(--status-error) 10%, transparent)",
    iconColor: T.red,
  },
  orange: {
    iconBg: "color-mix(in srgb, var(--primary) 12%, transparent)",
    iconColor: "var(--primary)",
  },
  cyan: {
    iconBg: "color-mix(in srgb, var(--accent) 12%, transparent)",
    iconColor: "var(--accent)",
  },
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
    <div data-kpi
      style={{
        background: T.bgCard,
        border: `1px solid ${T.border}`,
        borderRadius: 14,
        padding: "16px 24px",
        display: "flex",
        alignItems: "center",
        gap: 16,
        boxShadow: "none",
        transition: "box-shadow 0.2s, transform 0.2s",
        cursor: "default",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
        (e.currentTarget as HTMLDivElement).style.transform =
          "translateY(0)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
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
            fontSize: "var(--tipo-caption)",
            fontWeight: 600,
            color: T.textMid,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            marginBottom: 4.0,
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "var(--tipo-titulo)",
            fontWeight: 800,
            color: T.navy,
            letterSpacing: "-0.02em",
            lineHeight: 1,
          }}
        >
          {value}
        </p>
        {delta && (
          <p style={{ fontSize: "var(--tipo-caption)", color: T.textFaint, marginTop: 2.0 }}>
            {delta}
          </p>
        )}
      </div>
    </div>
  );
};
