"use client";

/**
 * CalculadoraGas — Simulador de Instalaciones de Gas Combustible
 * Norma: Decreto 66 SEC Chile · NCh 1079 · ASTM B88
 * Motor: GasEngine (src/lib/engines/gas.ts)
 * Estilo: HUD Premium — Tailwind CSS v4 Engineering palette
 */

import React, { useState, useMemo, useCallback } from "react";
import {
  Flame,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Ruler,
  Wind,
  Gauge,
  ChevronDown,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GasEngine,
  GasInput,
  GasResult,
  GasType,
  CopperGrade,
  ArtefactoGas,
} from "@/lib/engines/gas";
import {
  EngineeringCard,
  TechnicalGlass,
  StatusBadge,
  DataMetric,
  HUDFrame,
} from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

/* ─────────────────────────── tipos locales ─────────────────────────── */

type ArtefactoTipo = ArtefactoGas["tipo"];

interface ArtefactoRow extends ArtefactoGas {
  id: string;
}

/* ─────────────────────────── constantes ────────────────────────────── */

const TIPO_ARTEFACTO_INFO: Record<
  ArtefactoTipo,
  { label: string; descripcion: string; color: string }
> = {
  A: {
    label:      "Tipo A — Circuito Sellado",
    descripcion: "Tiro forzado, cámara estanca. Ej: Calefón Turbo.",
    color:       "text-green-600",
  },
  B: {
    label:      "Tipo B — Tiro Natural Abierto",
    descripcion: "Quema en cámara abierta. Ej: Cocina, Calefón convencional.",
    color:       "text-engineering-navy",
  },
  C: {
    label:      "Tipo C — Sin Ducto de Evacuación",
    descripcion: "Vierte gases al recinto. REQUIERE ventilación especial.",
    color:       "text-engineering-red",
  },
};

/* ─────────────────────────── helpers ───────────────────────────────── */

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

function buildDefaultArtefacto(): ArtefactoRow {
  return {
    id:             uid(),
    tipo:           "B",
    nombre:         "Cocina 4 quemadores",
    potenciaMcalH:  8,
  };
}

/* ─────────────────────────── sub-componentes ───────────────────────── */

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? options[0];

  return (
    <div className="space-y-2 relative">
      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 text-sm font-black text-engineering-navy hover:border-engineering-red/30 focus:outline-none focus:ring-2 focus:ring-engineering-red/10 transition-all shadow-inner"
      >
        <span>{selected.label}</span>
        <ChevronDown
          size={14}
          className={cn(
            "text-slate-400 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute z-50 top-full mt-2 left-0 right-0 bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden"
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={cn(
                  "w-full px-5 py-4 text-left text-[11px] font-black uppercase tracking-widest transition-colors",
                  opt.value === value
                    ? "bg-engineering-navy text-white"
                    : "hover:bg-slate-50 text-slate-700"
                )}
              >
                {opt.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface NumberInputProps {
  label: string;
  sublabel?: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  min?: number;
  step?: number;
}

function NumberInput({ label, sublabel, value, onChange, unit, min, step }: NumberInputProps) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-baseline">
        <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
          {label}
        </label>
        {sublabel && (
          <span className="text-[8px] font-bold text-slate-300 uppercase tracking-widest">
            {sublabel}
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type="number"
          value={value}
          min={min}
          step={step}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-5 pr-16 text-sm font-black text-engineering-navy outline-none focus:border-engineering-red/40 focus:bg-white focus:ring-2 focus:ring-engineering-red/10 transition-all shadow-inner tabular-nums"
        />
        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300 uppercase tracking-widest pointer-events-none">
          {unit}
        </span>
      </div>
    </div>
  );
}

interface ArtefactoEditorProps {
  row: ArtefactoRow;
  index: number;
  total: number;
  onChange: (id: string, field: keyof ArtefactoRow, value: string) => void;
  onRemove: (id: string) => void;
}

function ArtefactoEditor({ row, index, total, onChange, onRemove }: ArtefactoEditorProps) {
  const info = TIPO_ARTEFACTO_INFO[row.tipo];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-slate-50/70 border border-slate-100 rounded-2xl p-5 group hover:border-slate-200 transition-all"
    >
      <div className="flex items-start gap-4">
        {/* Número */}
        <div className="flex flex-col items-center gap-1 pt-3 shrink-0">
          <Flame size={13} className={cn("transition-colors", info.color)} />
          <span className="text-[9px] font-black text-slate-300 tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>

        {/* Campos */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Nombre */}
          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Artefacto
            </label>
            <input
              value={row.nombre}
              onChange={(e) => onChange(row.id, "nombre", e.target.value)}
              placeholder="Ej: Cocina / Calefón"
              className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 text-[11px] font-bold text-engineering-navy outline-none focus:border-engineering-red/40 transition-all"
            />
          </div>

          {/* Tipo */}
          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Tipo Dec. 66
            </label>
            <select
              value={row.tipo}
              onChange={(e) => onChange(row.id, "tipo", e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 text-[11px] font-bold text-engineering-navy outline-none focus:border-engineering-red/40 transition-all appearance-none"
            >
              <option value="A">Tipo A — Circuito sellado</option>
              <option value="B">Tipo B — Tiro natural abierto</option>
              <option value="C">Tipo C — Sin evacuación</option>
            </select>
          </div>

          {/* Potencia */}
          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Potencia <span className="text-slate-300">(Mcal/h)</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={0.1}
                step={0.5}
                value={row.potenciaMcalH}
                onChange={(e) => onChange(row.id, "potenciaMcalH", e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl py-3 pl-4 pr-14 text-[11px] font-bold text-engineering-navy outline-none focus:border-engineering-red/40 transition-all tabular-nums"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] font-black text-slate-300 uppercase">
                Mcal/h
              </span>
            </div>
          </div>
        </div>

        {/* Eliminar */}
        <button
          type="button"
          onClick={() => onRemove(row.id)}
          disabled={total <= 1}
          className="mt-2 p-2 rounded-xl text-slate-300 hover:text-engineering-red hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {/* Descripción del tipo */}
      <p className={cn("text-[9px] font-bold uppercase tracking-wide mt-3 ml-9", info.color)}>
        {info.descripcion}
      </p>
    </motion.div>
  );
}

/* ─────────────────────────── componente principal ──────────────────── */

export default function CalculadoraGas() {
  /* ── estado ── */
  const [potencia,   setPotencia]   = useState<string>("25");
  const [longitud,   setLongitud]   = useState<string>("12");
  const [tipoGas,    setTipoGas]    = useState<GasType>("GLP");
  const [grado,      setGrado]      = useState<CopperGrade>("L");
  const [artefactos, setArtefactos] = useState<ArtefactoRow[]>([
    buildDefaultArtefacto(),
  ]);

  /* ── mutaciones de artefactos ── */
  const addArtefacto = useCallback(() => {
    setArtefactos((prev) => [...prev, buildDefaultArtefacto()]);
  }, []);

  const removeArtefacto = useCallback((id: string) => {
    setArtefactos((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const updateArtefacto = useCallback(
    (id: string, field: keyof ArtefactoRow, value: string) => {
      setArtefactos((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          if (field === "nombre") return { ...a, nombre: value };
          if (field === "tipo")   return { ...a, tipo: value as ArtefactoTipo };
          if (field === "potenciaMcalH")
            return { ...a, potenciaMcalH: parseFloat(value) || 0 };
          return a;
        })
      );
    },
    []
  );

  /* ── cálculo reactivo ── */
  const result = useMemo<GasResult | null>(() => {
    const p = parseFloat(potencia);
    const l = parseFloat(longitud);
    if (isNaN(p) || isNaN(l) || p <= 0 || l <= 0) return null;

    const input: GasInput = {
      potenciaMcalH: p,
      longitudMetros: l,
      tipoGas,
      gradoCobre: grado,
      artefactos: artefactos
        .filter((a) => a.potenciaMcalH > 0 && a.nombre.trim() !== "")
        .map(({ tipo, nombre, potenciaMcalH }) => ({ tipo, nombre, potenciaMcalH })),
    };
    return GasEngine.audit(input);
  }, [potencia, longitud, tipoGas, grado, artefactos]);

  /* ── vista ── */
  return (
    <div className="space-y-8">
      <EngineeringCard
        title="Calculadora de Gas Combustible"
        subtitle="Instalaciones Domiciliarias // DEC_66_SEC_ENGINE V1.0"
        variant="red"
        status={result ? (result.isValid ? "CUMPLE DEC.66" : "REVISAR SEC") : "EN ESPERA"}
      >
        <div className="space-y-10">

          {/* Parámetros del tramo */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <NumberInput
              label="Potencia Total"
              sublabel="Suma artefactos"
              value={potencia}
              onChange={setPotencia}
              unit="Mcal/h"
              min={0.1}
              step={0.5}
            />
            <NumberInput
              label="Longitud del Tramo"
              sublabel="Metros lineales"
              value={longitud}
              onChange={setLongitud}
              unit="m"
              min={0.5}
              step={0.5}
            />
            <SelectField<GasType>
              label="Tipo de Gas"
              value={tipoGas}
              onChange={setTipoGas}
              options={[
                { value: "GLP", label: "GLP — Gas Licuado (Propano/Butano)" },
                { value: "GN",  label: "GN — Gas Natural (Metrogas)" },
              ]}
            />
            <SelectField<CopperGrade>
              label="Grado Cañería Cobre"
              value={grado}
              onChange={setGrado}
              options={[
                { value: "L", label: "Grado L — Uso residencial" },
                { value: "K", label: "Grado K — Servicio pesado" },
              ]}
            />
          </div>

          {/* Separador */}
          <div className="h-px bg-gradient-to-r from-transparent via-slate-100 to-transparent" />

          {/* Gestión de artefactos */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Flame size={16} className="text-engineering-red" />
                <span className="text-[11px] font-black text-engineering-navy uppercase tracking-widest">
                  Artefactos Instalados
                </span>
                <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-3 py-1 rounded-full uppercase tracking-widest">
                  {artefactos.length} {artefactos.length === 1 ? "artefacto" : "artefactos"}
                </span>
              </div>
              <button
                type="button"
                onClick={addArtefacto}
                className="flex items-center gap-2 px-5 py-2.5 bg-engineering-red text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-engineering-navy transition-colors shadow-lg"
              >
                <Plus size={13} /> Agregar Artefacto
              </button>
            </div>

            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {artefactos.map((art, idx) => (
                  <ArtefactoEditor
                    key={art.id}
                    row={art}
                    index={idx}
                    total={artefactos.length}
                    onChange={updateArtefacto}
                    onRemove={removeArtefacto}
                  />
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Separador */}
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
                {/* Métricas clave */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <TechnicalGlass className="p-7">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-red-50 rounded-xl text-engineering-red">
                        <Gauge size={16} />
                      </div>
                      <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
                        Caudal
                      </span>
                    </div>
                    <DataMetric
                      label="Caudal Volumétrico"
                      value={result.caudalM3H.toFixed(3)}
                      unit="m³/h"
                    />
                  </TechnicalGlass>

                  <TechnicalGlass className="p-7">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-red-50 rounded-xl text-engineering-red">
                        <Ruler size={16} />
                      </div>
                      <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
                        Diámetro
                      </span>
                    </div>
                    <DataMetric
                      label={`Cobre Grado ${grado} — ${result.diametroNominal}`}
                      value={result.diametroInteriorMm}
                      unit="mm int."
                    />
                  </TechnicalGlass>

                  <TechnicalGlass className="p-7">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-red-50 rounded-xl text-engineering-red">
                        <Gauge size={16} />
                      </div>
                      <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
                        Pérdida
                      </span>
                    </div>
                    <DataMetric
                      label="Pérdida de Carga"
                      value={result.perdidaCargaMmca.toFixed(2)}
                      unit="mm.c.a."
                      subValue={`${result.perdidaCargaPa.toFixed(1)} Pa — Renouard`}
                    />
                  </TechnicalGlass>

                  <TechnicalGlass className="p-7">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-red-50 rounded-xl text-engineering-red">
                        <Wind size={16} />
                      </div>
                      <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
                        Ventilación
                      </span>
                    </div>
                    <DataMetric
                      label="Área Admisión Mínima"
                      value={result.areaMinimaAdmisionCm2}
                      unit="cm²"
                      subValue={`Evacuación: ${result.areaMinimaEvacuacionCm2} cm²`}
                    />
                  </TechnicalGlass>
                </div>

                {/* Panel de ventilación detallado */}
                <HUDFrame title="Áreas de Ventilación Requeridas — Dec. 66 Art. 59–61">
                  <div className="grid grid-cols-2 gap-8 pt-2">
                    <div className="space-y-2">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Rejilla de Admisión de Aire
                      </p>
                      <p className="text-2xl font-black text-engineering-navy tabular-nums">
                        {result.areaMinimaAdmisionCm2}{" "}
                        <span className="text-[11px] font-bold text-slate-400">cm²</span>
                      </p>
                      <p className="text-[8px] font-bold text-slate-300 uppercase tracking-wide">
                        Parte inferior del recinto
                      </p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Rejilla de Evacuación
                      </p>
                      <p className="text-2xl font-black text-engineering-navy tabular-nums">
                        {result.areaMinimaEvacuacionCm2}{" "}
                        <span className="text-[11px] font-bold text-slate-400">cm²</span>
                      </p>
                      <p className="text-[8px] font-bold text-slate-300 uppercase tracking-wide">
                        Parte superior del recinto
                      </p>
                    </div>
                  </div>
                </HUDFrame>

                {/* Badge de cumplimiento */}
                <div
                  className={cn(
                    "rounded-[2rem] border p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 transition-all duration-500",
                    result.isValid
                      ? "bg-green-50 border-green-100"
                      : "bg-red-50 border-red-100"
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
                          result.isValid ? "text-green-700" : "text-engineering-red"
                        )}
                      >
                        {result.isValid
                          ? "Instalación cumple Decreto 66 SEC Chile"
                          : "Advertencias normativas — Revisar diseño"}
                      </p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                        {result.normativeReference}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={result.isValid ? "CUMPLE" : "REVISAR"}
                    variant={result.isValid ? "green" : "red"}
                  />
                </div>

                {/* Advertencias */}
                {result.warnings.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="space-y-3"
                  >
                    {result.warnings.map((w, i) => (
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
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <div className="w-20 h-20 rounded-[2rem] bg-slate-50 border border-slate-100 flex items-center justify-center mb-6">
                  <Flame size={32} className="text-slate-200" />
                </div>
                <p className="text-[11px] font-black text-slate-300 uppercase tracking-[0.5em]">
                  Ingresa los parámetros del tramo
                </p>
                <p className="text-[9px] font-bold text-slate-200 uppercase tracking-widest mt-2">
                  DEC. 66 SEC // Fórmula de Renouard activa
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Nota normativa */}
          <div className="flex items-start gap-4 p-6 bg-red-50/50 border border-red-100 rounded-2xl">
            <Info size={14} className="text-engineering-red mt-0.5 shrink-0" />
            <p className="text-[9px] font-bold text-engineering-red uppercase leading-relaxed tracking-[0.15em]">
              Motor Dec. 66 V1.0 — Pérdida de carga calculada mediante la fórmula de Renouard
              para baja presión. Diámetros comerciales según ASTM B88 / NCh 1079. Áreas de
              ventilación según Art. 59 y 61 del Decreto 66 SEC Chile. Instalaciones {">"}
              100 Mcal/h requieren Instalador Autorizado Clase A o B.
            </p>
          </div>
        </div>
      </EngineeringCard>
    </div>
  );
}
