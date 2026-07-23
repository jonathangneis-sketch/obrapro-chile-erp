"use client";

/**
 * CalcLayout — Layout de 2 columnas para planillas de especialidad.
 * Izquierda: Formulario de inputs
 * Derecha: Panel de resultados + badges de cumplimiento (sticky en desktop)
 *
 * Exporta también sub-componentes reutilizables:
 *  - CalcSection: bloque con encabezado + descripción
 *  - CalcField: wrapper de input estilizado
 *  - CalcResultCard: tarjeta de KPI individual
 *  - CalcResultBlock: bloque de resultados con título
 *  - CalcComplianceBanner: banner grande de cumplimiento normativo
 *  - CalcTableWrapper: contenedor estilizado para tablas densas
 */

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Layout principal 2 columnas ───────────────────────────────────────────────

export function CalcLayout({
  left,
  right,
  className,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start", className)}>
      {/* Columna izquierda: Inputs */}
      <div className="flex flex-col gap-5">{left}</div>

      {/* Columna derecha: Resultados — sticky en desktop */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-24">{right}</div>
    </div>
  );
}

// ── Sección con encabezado dentro del formulario ──────────────────────────────

export function CalcSection({
  title,
  description,
  accent,
  children,
  className,
  action,
}: {
  title: string;
  description?: string;
  accent?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden",
        className
      )}
    >
      <div
        className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4"
        style={accent ? { borderTop: `2px solid ${accent}` } : undefined}
      >
        <div>
          <h3 className="text-[13px] font-black text-[var(--text-primary)] tracking-tight leading-tight">
            {title}
          </h3>
          {description && (
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-medium leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

// ── Grid de inputs ────────────────────────────────────────────────────────────

export function CalcInputGrid({
  children,
  cols = 2,
}: {
  children: React.ReactNode;
  cols?: 1 | 2 | 3;
}) {
  return (
    <div
      className={cn(
        "grid gap-4",
        cols === 1 && "grid-cols-1",
        cols === 2 && "grid-cols-1 sm:grid-cols-2",
        cols === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
      )}
    >
      {children}
    </div>
  );
}

// ── Campo de input estilizado ─────────────────────────────────────────────────

export function CalcField({
  label,
  unit,
  children,
  hint,
  className,
  colSpan,
}: {
  label: string;
  unit?: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
  colSpan?: 2 | 3;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        colSpan === 2 && "sm:col-span-2",
        colSpan === 3 && "sm:col-span-3",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.12em]">
          {label}
        </label>
        {unit && (
          <span className="text-[9px] font-bold text-[var(--text-muted)] bg-[var(--bg-elevated)] px-2 py-0.5 rounded-md border border-[var(--border-subtle)]">
            {unit}
          </span>
        )}
      </div>
      {children}
      {hint && (
        <p className="text-[10px] text-[var(--text-muted)] font-medium leading-relaxed flex items-start gap-1">
          <Info size={10} className="shrink-0 mt-0.5 text-[var(--primary)]" />
          {hint}
        </p>
      )}
    </div>
  );
}

// ── Estilos de input compartidos (para usar con style={inputCls}) ─────────────

export const inputCls =
  "w-full px-3 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/20 transition-all placeholder:text-[var(--text-muted)] placeholder:font-sans";

export const selectCls =
  "w-full px-3 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-all cursor-pointer";

// ── Panel de resultados ───────────────────────────────────────────────────────

export function CalcResultPanel({
  title,
  children,
  accent,
  emptyText,
}: {
  title: string;
  children?: React.ReactNode;
  accent?: string;
  emptyText?: string;
}) {
  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
      <div
        className="px-5 py-3.5 border-b border-[var(--border-subtle)]"
        style={accent ? { borderTop: `2px solid ${accent}` } : undefined}
      >
        <h4 className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--text-muted)]">
          {title}
        </h4>
      </div>
      {children ? (
        <div className="divide-y divide-[var(--border-subtle)]">{children}</div>
      ) : (
        <div className="p-8 text-center">
          <p className="text-[12px] text-[var(--text-muted)] font-medium">
            {emptyText ?? "Ingresa los parámetros para ver resultados."}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Fila de resultado individual ──────────────────────────────────────────────

export function CalcResultRow({
  label,
  value,
  unit,
  status,
  highlight,
  mono,
}: {
  label: string;
  value: string | number;
  unit?: string;
  status?: "ok" | "warning" | "error" | "info" | "neutral";
  highlight?: boolean;
  mono?: boolean;
}) {
  const statusColor = {
    ok: "text-emerald-600",
    warning: "text-amber-600",
    error: "text-red-500",
    info: "text-[var(--primary)]",
    neutral: "text-[var(--text-primary)]",
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between px-5 py-3 gap-4",
        highlight && "bg-[var(--primary)]/5",
      )}
    >
      <span
        className={cn(
          "text-[12px] text-[var(--text-secondary)] leading-tight",
          highlight && "font-bold text-[var(--text-primary)]"
        )}
      >
        {label}
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={cn(
            "text-[13px] font-black tabular-nums",
            status ? statusColor[status] : "text-[var(--text-primary)]",
            mono && "font-mono",
          )}
        >
          {value}
        </span>
        {unit && (
          <span className="text-[10px] font-medium text-[var(--text-muted)]">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Tarjeta KPI individual ────────────────────────────────────────────────────

export function CalcKpiCard({
  label,
  value,
  sub,
  accent = "var(--primary)",
  icon: Icon,
  idx = 0,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  icon?: React.ElementType;
  idx?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.05 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 relative overflow-hidden"
    >
      <div
        className="absolute top-0 left-0 right-0 h-0.5"
        style={{ background: accent }}
      />
      {Icon && (
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center mb-3"
          style={{ background: `${accent}18`, color: accent }}
        >
          <Icon size={16} strokeWidth={1.5} />
        </div>
      )}
      <p className="text-[9px] font-black uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1">
        {label}
      </p>
      <p
        className="text-[18px] font-black leading-none mb-1 font-mono tabular-nums"
        style={{ color: accent }}
      >
        {value}
      </p>
      {sub && (
        <p className="text-[10px] text-[var(--text-muted)] font-medium leading-tight">
          {sub}
        </p>
      )}
    </motion.div>
  );
}

// ── Banner grande de cumplimiento normativo ───────────────────────────────────

export function CalcComplianceBanner({
  cumple,
  label,
  detail,
  norma,
}: {
  cumple: boolean | null;
  label: string;
  detail?: string;
  norma?: string;
}) {
  if (cumple === null) {
    return (
      <div className="flex items-start gap-3 p-4 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl">
        <Info size={18} className="text-[var(--text-muted)] shrink-0 mt-0.5" />
        <div>
          <p className="text-[12px] font-bold text-[var(--text-secondary)]">{label}</p>
          {detail && <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{detail}</p>}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "flex items-start gap-3 p-4 rounded-xl border",
        cumple
          ? "bg-emerald-500/8 border-emerald-500/25"
          : "bg-red-500/8 border-red-500/25"
      )}
    >
      {cumple ? (
        <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
      ) : (
        <XCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
      )}
      <div className="flex-1">
        <p
          className={cn(
            "text-[13px] font-black",
            cumple ? "text-emerald-600" : "text-red-500"
          )}
        >
          {cumple ? "✓ Cumple" : "✗ No Cumple"} — {label}
        </p>
        {detail && (
          <p
            className={cn(
              "text-[11px] mt-1 font-medium leading-relaxed",
              cumple ? "text-emerald-600/80" : "text-red-500/80"
            )}
          >
            {detail}
          </p>
        )}
        {norma && (
          <p className="text-[9px] font-black uppercase tracking-wider text-[var(--text-muted)] mt-2">
            {norma}
          </p>
        )}
      </div>
    </motion.div>
  );
}

// ── Wrapper para tablas densas ────────────────────────────────────────────────

export function CalcTableWrapper({
  children,
  title,
  description,
  action,
  accent,
}: {
  children: React.ReactNode;
  title?: string;
  description?: string;
  action?: React.ReactNode;
  accent?: string;
}) {
  return (
    <div
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
      style={accent ? { borderTop: `2px solid ${accent}` } : undefined}
    >
      {(title || action) && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <div>
            {title && (
              <h3 className="text-[12px] font-black text-[var(--text-primary)] uppercase tracking-tight">
                {title}
              </h3>
            )}
            {description && (
              <p className="text-[10px] text-[var(--text-muted)] mt-0.5 font-medium">
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

// ── Divisor con etiqueta ──────────────────────────────────────────────────────

export function CalcDivider({ label }: { label?: string }) {
  if (!label) return <div className="h-px bg-[var(--border-subtle)] my-2" />;
  return (
    <div className="flex items-center gap-3 my-1">
      <div className="h-px flex-1 bg-[var(--border-subtle)]" />
      <span className="text-[9px] font-black uppercase tracking-[0.15em] text-[var(--text-muted)]">
        {label}
      </span>
      <div className="h-px flex-1 bg-[var(--border-subtle)]" />
    </div>
  );
}

// ── Alerta de advertencia inline ──────────────────────────────────────────────

export function CalcWarning({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 p-3 bg-amber-500/8 border border-amber-500/20 rounded-xl">
      <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 leading-relaxed">
        {children}
      </p>
    </div>
  );
}
