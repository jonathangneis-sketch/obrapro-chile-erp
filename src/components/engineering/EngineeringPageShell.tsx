"use client";

/**
 * EngineeringPageShell — Plantilla maestra compartida para todos los módulos
 * de especialidades de ingeniería de ObraPro.
 *
 * Proporciona:
 * - Header estándar: ← volver, icono, título, badge normativa, estado, acciones
 * - Sistema de tabs con navegación compartida
 * - Badge de estado de guardado (guardando / guardado v.X / sin guardar)
 * - Animaciones de entrada coherentes entre módulos
 */

import React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Clock,
  Lock,
  ArrowRightLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSubscription } from "@/hooks/useSubscription";
import { useRouter } from "next/navigation";

// ── Tipos ─────────────────────────────────────────────────────────────────────

export interface EngineeringTab {
  id: string;
  label: string;
  icon?: React.ElementType;
}

export interface EngineeringPageShellProps {
  /** ID del proyecto activo */
  proyectoId: string;
  /** Nombre del módulo (ej: "Estructural") */
  titulo: string;
  /** Subtítulo / normativa (ej: "NCh 433:2009 · NCh 430") */
  normativa: string;
  /** Icono del módulo */
  icon: React.ElementType;
  /** Color de acento del módulo */
  accent: string;
  /** Nombre del proyecto (para el header) */
  nombreProyecto?: string;
  /** Tabs del módulo */
  tabs: EngineeringTab[];
  /** Tab activo */
  activeTab: string;
  /** Callback para cambiar de tab */
  onTabChange: (tabId: string) => void;
  /** Estado del autoguardado */
  guardando?: boolean;
  /** Versión guardada (0 = sin guardar nunca) */
  version?: number;
  /** Botones de acción extra en el header */
  actions?: React.ReactNode;
  /** Contenido principal */
  children: React.ReactNode;
}

// ── Helper: Badge de estado de guardado ──────────────────────────────────────

function SaveStatusBadge({
  guardando,
  version,
}: {
  guardando?: boolean;
  version?: number;
}) {
  if (guardando) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl">
        <div className="w-3 h-3 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <span className="text-[10px] font-bold text-[var(--text-muted)]">Guardando...</span>
      </div>
    );
  }
  if (version && version > 0) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
        <CheckCircle2 size={12} className="text-emerald-500" />
        <span className="text-[10px] font-bold text-emerald-600">
          Guardado v{version}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
      <AlertTriangle size={12} className="text-amber-500" />
      <span className="text-[10px] font-bold text-amber-600">Sin guardar</span>
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export function EngineeringPageShell({
  proyectoId,
  titulo,
  normativa,
  icon: Icon,
  accent,
  nombreProyecto,
  tabs,
  activeTab,
  onTabChange,
  guardando,
  version,
  actions,
  children,
}: EngineeringPageShellProps) {
  const { canExportPdf, isPro, loading } = useSubscription();
  const canAutomateApu = isPro;
  const router = useRouter();

  const handleLockedClick = () => {
    router.push("/dashboard/billing");
  };
  return (
    <div className="p-6 md:p-10 lg:p-12 flex flex-col gap-8 min-h-screen bg-transparent">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
        <div>
          {/* Breadcrumb */}
          <Link
            href={`/dashboard/proyectos/${proyectoId}/ingenieria`}
            className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] uppercase tracking-wider mb-4 transition-colors w-fit"
          >
            <ChevronLeft size={14} /> Especialidades e Ingeniería
          </Link>

          {/* Título */}
          <div className="flex items-center gap-4 mb-2">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                background: `${accent}15`,
                border: `1px solid ${accent}30`,
                color: accent,
              }}
            >
              <Icon size={24} strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="font-sora text-3xl font-black text-[var(--text-primary)] tracking-tight m-0 leading-none">
                {titulo}
              </h1>
              {nombreProyecto && (
                <p className="text-[12px] font-medium text-[var(--text-muted)] mt-1 m-0">
                  {nombreProyecto}
                </p>
              )}
            </div>
          </div>

          {/* Normativa badge */}
          <div className="flex items-center gap-2 mt-3">
            <Shield size={12} className="text-[var(--text-muted)]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {normativa}
            </span>
          </div>
        </div>

        {/* Acciones del header */}
        <div className="flex gap-3 items-center flex-wrap">
          <SaveStatusBadge guardando={guardando} version={version} />
          {actions}
          
          {/* Botón de ERP Bridge (Global para todos los módulos) */}
          <button
            onClick={() => {
              if (canAutomateApu) {
                // Aquí iría el trigger de exportación (requeriría prop exportData)
                console.log("Exportando...");
              } else {
                handleLockedClick();
              }
            }}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border",
              canAutomateApu
                ? "bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/20 hover:bg-[var(--primary)]/20"
                : "bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500/20"
            )}
          >
            {canAutomateApu ? (
              <ArrowRightLeft size={14} />
            ) : (
              <Lock size={14} />
            )}
            Sincronizar a Presupuesto
          </button>
        </div>
      </div>

      {/* ── Sistema de Tabs ─────────────────────────────────────────────────── */}
      {tabs.length > 1 && (
        <div className="flex gap-1 p-1 bg-[var(--bg-base)] rounded-2xl w-fit overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={cn(
                  "flex items-center gap-2 px-5 py-2.5 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap",
                  isActive
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]",
                )}
              >
                {TabIcon && (
                  <TabIcon
                    size={14}
                    style={{ color: isActive ? accent : "inherit" }}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Contenido ──────────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="flex-1"
        >
          {children}
        </motion.div>
      </AnimatePresence>

      {/* No UpgradePrompt modal — real billing page used instead */}
    </div>
  );
}

// ── Componente auxiliar: Tabla de resultados estándar ────────────────────────

export interface ResultRow {
  label: string;
  value: string | number;
  unit?: string;
  status?: "ok" | "warning" | "error" | "info";
  highlight?: boolean;
}

export function ResultTable({
  rows,
  title,
}: {
  rows: ResultRow[];
  title?: string;
}) {
  const statusClass: Record<string, string> = {
    ok: "text-emerald-600",
    warning: "text-amber-600",
    error: "text-red-500",
    info: "text-[var(--primary)]",
  };

  return (
    <div className="bg-[var(--bg-surface)] rounded-[1.5rem] border border-[var(--border-subtle)] overflow-hidden">
      {title && (
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <h3 className="text-[11px] font-black uppercase tracking-[0.1em] text-[var(--text-muted)] m-0">
            {title}
          </h3>
        </div>
      )}
      <div className="divide-y divide-[var(--border-subtle)]">
        {rows.map((row, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center justify-between px-6 py-3",
              row.highlight && "bg-[var(--primary)]/5",
            )}
          >
            <span
              className={cn(
                "text-[12px] font-medium text-[var(--text-secondary)]",
                row.highlight && "font-bold text-[var(--text-primary)]",
              )}
            >
              {row.label}
            </span>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "text-[13px] font-black",
                  row.status
                    ? statusClass[row.status]
                    : "text-[var(--text-primary)]",
                )}
              >
                {row.value}
              </span>
              {row.unit && (
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  {row.unit}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Componente auxiliar: Badge de cumplimiento normativo ─────────────────────

export function ComplianceBadge({
  cumple,
  label,
  detail,
}: {
  cumple: boolean | null;
  label: string;
  detail?: string;
}) {
  if (cumple === null) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
        <Clock size={14} className="text-[var(--text-muted)]" />
        <div>
          <span className="text-[11px] font-bold text-[var(--text-muted)]">
            {label}
          </span>
          {detail && (
            <p className="text-[10px] text-[var(--text-muted)] m-0">{detail}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-xl border",
        cumple
          ? "bg-emerald-500/10 border-emerald-500/20"
          : "bg-red-500/10 border-red-500/20",
      )}
    >
      {cumple ? (
        <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
      ) : (
        <AlertTriangle size={14} className="text-red-500 shrink-0" />
      )}
      <div>
        <span
          className={cn(
            "text-[11px] font-bold",
            cumple ? "text-emerald-600" : "text-red-500",
          )}
        >
          {cumple ? "✓ Cumple" : "✗ No Cumple"} — {label}
        </span>
        {detail && (
          <p
            className={cn(
              "text-[10px] m-0",
              cumple ? "text-emerald-600/80" : "text-red-500/80",
            )}
          >
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}

// ── Componente auxiliar: Input de ingeniería estándar ────────────────────────

export function EngInput({
  label,
  value,
  onChange,
  type = "number",
  unit,
  step,
  min,
  max,
  disabled,
  className,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: "text" | "number";
  unit?: string;
  step?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          className={cn(
            "w-full px-3 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all",
            unit && "pr-14",
            disabled && "opacity-60 cursor-not-allowed",
          )}
        />
        {unit && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--text-muted)]">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Componente auxiliar: Select de ingeniería estándar ───────────────────────

export function EngSelect({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-all cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
