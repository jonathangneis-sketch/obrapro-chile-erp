"use client";

/**
 * CalculadoraSanitaria — RIDDA Hydraulic Simulator
 * Norma: RIDDA - Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado
 * Motor: HydraulicEngine (src/lib/engines/hydraulic.ts)
 * Estilo: HUD Premium — Tailwind CSS v4 con paleta Engineering
 */

import React, { useState, useMemo } from "react";
import {
  Droplets,
  AlertTriangle,
  CheckCircle2,
  Info,
  Gauge,
  Ruler,
  Waves,
  ChevronDown,
  Activity,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  HydraulicEngine,
  HydraulicInput,
  HydraulicResult,
} from "@/lib/engines/hydraulic";
import {
  EngineeringCard,
  TechnicalGlass,
  StatusBadge,
  DataMetric,
  HUDFrame,
} from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";
import { DataBridgeButton } from "@/components/ui/DataBridgeButton";
import { KPIDashboardHeader } from "@/components/ui/KPIDashboardHeader";

/* ─────────────────────────── tipos locales ─────────────────────────── */

type Material = HydraulicInput["material"];

interface MaterialOption {
  value: Material;
  label: string;
  description: string;
}

/* ─────────────────────────── constantes ────────────────────────────── */

const MATERIALS: MaterialOption[] = [
  {
    value: "Cobre",
    label: "Cobre",
    description: "Vel. máx. 2.0 m/s — Instalaciones interiores",
  },
  {
    value: "PPR",
    label: "PPR",
    description: "Vel. máx. 2.5 m/s — Polipropileno Random",
  },
  {
    value: "PEX",
    label: "PEX",
    description: "Vel. máx. 2.5 m/s — Polietileno Reticulado",
  },
  {
    value: "PVC",
    label: "PVC",
    description: "Vel. máx. 2.5 m/s — Cloruro de Polivinilo",
  },
];

/* ─────────────────────────── sub-componentes ───────────────────────── */

interface FieldProps {
  label: string;
  sublabel: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  min?: number;
  max?: number;
  unit: string;
}

function HUDInput({
  label,
  sublabel,
  value,
  onChange,
  unit,
  min,
  max,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-baseline">
        <label className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[0.25em]">
          {label}
        </label>
        <span className="text-[8px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
          {sublabel}
        </span>
      </div>
      <div className="relative">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl py-4 pl-5 pr-16 text-sm font-black text-engineering-navy outline-none focus:border-engineering-red/40 focus:bg-[var(--bg-surface)] focus:ring-2 focus:ring-engineering-red/10 transition-all shadow-inner tabular-nums"
        />
        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest pointer-events-none">
          {unit}
        </span>
      </div>
    </div>
  );
}

interface MaterialSelectorProps {
  value: Material;
  onChange: (v: Material) => void;
}

function MaterialSelector({ value, onChange }: MaterialSelectorProps) {
  const [open, setOpen] = useState(false);
  const selected = MATERIALS.find((m) => m.value === value) ?? MATERIALS[0];

  return (
    <div className="space-y-2 relative">
      <label className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[0.25em]">
        Material Tubería
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl py-4 px-5 text-sm font-black text-engineering-navy hover:border-engineering-red/30 focus:outline-none focus:ring-2 focus:ring-engineering-red/10 transition-all shadow-inner"
      >
        <span>{selected.label}</span>
        <ChevronDown
          size={14}
          className={cn(
            "text-[var(--text-muted)] transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 top-full mt-2 left-0 right-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl overflow-hidden"
          >
            {MATERIALS.map((mat) => (
              <button
                key={mat.value}
                type="button"
                onClick={() => {
                  onChange(mat.value);
                  setOpen(false);
                }}
                className={cn(
                  "w-full flex flex-col items-start px-5 py-4 text-left transition-colors",
                  mat.value === value
                    ? "bg-engineering-navy text-white"
                    : "hover:bg-[var(--bg-base)] text-[var(--text-primary)]",
                )}
              >
                <span className="text-[11px] font-black uppercase tracking-widest">
                  {mat.label}
                </span>
                <span
                  className={cn(
                    "text-[9px] font-bold mt-0.5 uppercase tracking-wide",
                    mat.value === value ? "text-white/60" : "text-[var(--text-muted)]",
                  )}
                >
                  {mat.description}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────────────── componente principal ──────────────────── */

export default function CalculadoraSanitaria() {
  /* ── estado ── */
  const [ucf, setUcf] = useState<string>("15");
  const [tramo, setTramo] = useState<string>("10");
  const [material, setMaterial] = useState<Material>("PPR");

  /* ── cálculo reactivo ── */
  const result = useMemo<HydraulicResult | null>(() => {
    const u = parseFloat(ucf);
    const l = parseFloat(tramo);
    if (isNaN(u) || isNaN(l) || u <= 0 || l <= 0) return null;
    return HydraulicEngine.audit({
      unidadesConsumo: u,
      longitudTramo: l,
      material,
    });
  }, [ucf, tramo, material]);

  /* ── vista ── */
  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <DataBridgeButton
          projectId="default_project"
          moduleType="sanitario"
          currentData={
            result && result.isValid
              ? [
                  {
                    code: `tub_${material.toLowerCase()}`,
                    description: `Tubería ${material} ${result.diametroSugeridoMm}mm`,
                    category: "Materiales",
                    quantity: parseFloat(tramo) || 0,
                    unit: "m",
                  },
                ]
              : []
          }
        />
      </div>
      <KPIDashboardHeader
        title="Auditoría Sanitaria RIDDA"
        kpis={[
          {
            title: "QMP (Gasto Máx)",
            value: result ? result.qmp.toFixed(1) : "0",
            unit: "L/min",
            status: "neutral",
          },
          {
            title: "Diámetro Sugerido",
            value: result ? result.diametroSugeridoMm.toFixed(0) : "-",
            unit: "mm",
            status: "neutral",
          },
          {
            title: "Pérdida Carga",
            value: result ? result.perdidaCargaEstimada.toFixed(2) : "-",
            unit: "mca",
            status: result?.isValid ? "success" : "warning",
          },
          {
            title: "Estado RIDDA",
            value: result ? (result.isValid ? "CUMPLE" : "FALLO") : "EN ESPERA",
            status: result?.isValid ? "success" : result ? "error" : "neutral",
          },
        ]}
      >
        <EngineeringCard
          title="Calculadora Sanitaria RIDDA"
          subtitle="Arranque Domiciliario // RIDDA_HYDRAULIC_ENGINE V2.1"
          variant="navy"
          status={
            result
              ? result.isValid
                ? "CUMPLE RIDDA"
                : "REVISAR RIDDA"
              : "EN ESPERA"
          }
        >
          <div className="space-y-10">
            {/* Sección de Entrada */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <HUDInput
                label="U.C.F. Acumuladas"
                sublabel="Unidades de Consumo Físico"
                value={ucf}
                onChange={setUcf}
                unit="ucf"
                min={1}
                max={5000}
              />
              <HUDInput
                label="Longitud del Tramo"
                sublabel="Metros lineales"
                value={tramo}
                onChange={setTramo}
                unit="m"
                min={1}
                max={1000}
              />
              <MaterialSelector value={material} onChange={setMaterial} />
            </div>

            {/* Separador HUD */}
            <div className="h-px bg-gradient-to-r from-transparent via-slate-100 to-transparent" />

            {/* Resultados */}
            <AnimatePresence mode="wait">
              {result ? (
                <motion.div
                  key="results"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className="space-y-8"
                >
                  {/* Métricas principales */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <TechnicalGlass className="p-8">
                      <div className="flex items-center gap-3 mb-5">
                        <div className="p-2.5 bg-blue-50 rounded-xl text-engineering-navy">
                          <Waves size={18} />
                        </div>
                        <span className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[0.25em]">
                          Caudal Máximo
                        </span>
                      </div>
                      <DataMetric
                        label="Gasto Máximo Probable (QMP)"
                        value={result.qmp.toFixed(2)}
                        unit="L/min"
                        subValue={`QMP = 1.7391 × UCF^0.6891`}
                      />
                    </TechnicalGlass>

                    <TechnicalGlass className="p-8">
                      <div className="flex items-center gap-3 mb-5">
                        <div className="p-2.5 bg-blue-50 rounded-xl text-engineering-navy">
                          <Ruler size={18} />
                        </div>
                        <span className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[0.25em]">
                          Diámetro Nominal
                        </span>
                      </div>
                      <DataMetric
                        label="Diámetro Comercial Sugerido"
                        value={result.diametroSugeridoMm}
                        unit="mm"
                        subValue={`Material: ${material}`}
                      />
                    </TechnicalGlass>

                    <TechnicalGlass className="p-8">
                      <div className="flex items-center gap-3 mb-5">
                        <div className="p-2.5 bg-blue-50 rounded-xl text-engineering-navy">
                          <Gauge size={18} />
                        </div>
                        <span className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[0.25em]">
                          Pérdida de Carga
                        </span>
                      </div>
                      <DataMetric
                        label="Pérdida Estimada Tramo"
                        value={result.perdidaCargaEstimada.toFixed(3)}
                        unit="m.c.a."
                        subValue="Hazen-Williams simplificado"
                      />
                    </TechnicalGlass>
                  </div>

                  {/* Gasto instalado */}
                  <HUDFrame title="Gasto Instalado (Q.inst.)">
                    <div className="flex items-center justify-between py-2">
                      <div className="flex items-center gap-3">
                        <Activity size={16} className="text-[var(--text-muted)]" />
                        <span className="text-[11px] font-black text-engineering-navy uppercase tracking-widest">
                          Caudal Instalado Aproximado
                        </span>
                      </div>
                      <span className="text-lg font-black text-engineering-navy tabular-nums">
                        {result.qinst.toFixed(2)}{" "}
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          L/min
                        </span>
                      </span>
                    </div>
                  </HUDFrame>

                  {/* Panel de cumplimiento normativo */}
                  <div
                    className={cn(
                      "rounded-[2rem] border p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 transition-all duration-500",
                      result.isValid
                        ? "bg-green-50 border-green-100"
                        : "bg-red-50 border-red-100",
                    )}
                  >
                    <div className="flex items-center gap-5">
                      {result.isValid ? (
                        <div className="p-3 bg-green-100 rounded-2xl text-green-600">
                          <CheckCircle2 size={24} />
                        </div>
                      ) : (
                        <div className="p-3 bg-red-100 rounded-2xl text-engineering-red">
                          <AlertTriangle size={24} />
                        </div>
                      )}
                      <div className="space-y-1">
                        <p
                          className={cn(
                            "text-[11px] font-black uppercase tracking-widest",
                            result.isValid
                              ? "text-green-700"
                              : "text-engineering-red",
                          )}
                        >
                          {result.isValid
                            ? "Sistema en cumplimiento RIDDA"
                            : "Advertencias normativas detectadas"}
                        </p>
                        <p className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-[0.2em]">
                          {result.normativeReference}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      status={result.isValid ? "CUMPLE" : "REVISAR"}
                      variant={result.isValid ? "green" : "red"}
                    />
                  </div>

                  {/* Advertencias detalladas */}
                  {result.warnings.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="space-y-3"
                    >
                      {result.warnings.map((w: string, i: number) => (
                        <div
                          key={i}
                          className="flex items-start gap-4 p-5 bg-red-50 border border-red-100 rounded-2xl"
                        >
                          <AlertTriangle
                            size={14}
                            className="text-engineering-red mt-0.5 shrink-0"
                          />
                          <p className="text-[10px] font-bold text-engineering-red uppercase leading-relaxed tracking-wide">
                            {w}
                          </p>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-20 text-center"
                >
                  <div className="w-20 h-20 rounded-[2rem] bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center mb-6">
                    <Droplets size={32} className="text-[var(--text-primary)]" />
                  </div>
                  <p className="text-[11px] font-black text-[var(--text-secondary)] uppercase tracking-[0.5em]">
                    Ingresa los parámetros para calcular
                  </p>
                  <p className="text-[9px] font-bold text-[var(--text-primary)] uppercase tracking-widest mt-2">
                    RIDDA // Fórmula QMP activa
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Nota normativa */}
            <div className="flex items-start gap-4 p-6 bg-blue-50/60 border border-blue-100 rounded-2xl">
              <Info
                size={14}
                className="text-engineering-navy mt-0.5 shrink-0"
              />
              <p className="text-[9px] font-bold text-engineering-navy uppercase leading-relaxed tracking-[0.15em]">
                Motor RIDDA V2.1 — Los resultados se basan en la fórmula
                estocástica de Hunter modificada para instalaciones
                domiciliarias chilenas. Pérdidas calculadas mediante la ecuación
                de Hazen-Williams. Referencia: RIDDA Anexo N°3 (MOP Chile).
              </p>
            </div>
          </div>
        </EngineeringCard>
      </KPIDashboardHeader>
    </div>
  );
}
