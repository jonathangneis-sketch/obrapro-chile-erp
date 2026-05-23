"use client";

/**
 * SimuladorTermico — OGUC Thermal Transmittance Simulator
 * Norma: OGUC Art. 4.1.10 (MINVU Chile)
 * Motor: ThermalEngine (src/lib/engines/thermal.ts)
 * Estilo: HUD Premium — Tailwind CSS v4 con paleta Engineering
 */

import React, { useState, useMemo, useCallback } from "react";
import {
  Thermometer,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Layers,
  ChevronDown,
  GripVertical,
  MapPin,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ThermalEngine,
  MaterialLayer,
  ThermalAuditInput,
  ThermalResult,
} from "@/lib/engines/thermal";
import {
  EngineeringCard,
  TechnicalGlass,
  StatusBadge,
  DataMetric,
  HUDFrame,
} from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

/* ─────────────────────────── tipos locales ─────────────────────────── */

type Orientation = ThermalAuditInput["orientation"];

/** Capa de material con `id` local para manejo de lista en React */
interface LayerRow extends MaterialLayer {
  id: string;
  /** Espesor en centímetros (entrada del usuario); se convierte a metros al auditar */
  thicknessCm: number;
}

interface ZoneOption {
  value: number;
  label: string;
  region: string;
}

/* ─────────────────────────── constantes ────────────────────────────── */

const THERMAL_ZONES: ZoneOption[] = [
  { value: 1, label: "Zona 1",  region: "Arica / Antofagasta" },
  { value: 2, label: "Zona 2",  region: "Atacama / Coquimbo" },
  { value: 3, label: "Zona 3",  region: "Valparaíso / Metropolitana" },
  { value: 4, label: "Zona 4",  region: "O'Higgins / Maule" },
  { value: 5, label: "Zona 5",  region: "Biobío / Araucanía" },
  { value: 6, label: "Zona 6",  region: "Los Lagos / Los Ríos" },
  { value: 7, label: "Zona 7",  region: "Aysén / Magallanes" },
];

const ORIENTATIONS: { value: Orientation; label: string }[] = [
  { value: "N", label: "Norte" },
  { value: "S", label: "Sur"   },
  { value: "E", label: "Este"  },
  { value: "O", label: "Oeste" },
];

/** Catálogo de materiales de referencia para autorrelleno */
const MATERIAL_CATALOG: Pick<LayerRow, "name" | "conductivityWmk">[] = [
  { name: "Hormigón Armado",      conductivityWmk: 1.63 },
  { name: "Ladrillo Cerámico",    conductivityWmk: 0.80 },
  { name: "Ladrillo Prensado",    conductivityWmk: 0.58 },
  { name: "Lana de Vidrio",       conductivityWmk: 0.04 },
  { name: "Lana de Roca",         conductivityWmk: 0.038 },
  { name: "Poliestireno (EPS)",   conductivityWmk: 0.038 },
  { name: "Placa de Yeso",        conductivityWmk: 0.17 },
  { name: "Madera Pino",          conductivityWmk: 0.12 },
  { name: "Adobe",                conductivityWmk: 0.70 },
  { name: "Vidrio Simple",        conductivityWmk: 1.00 },
];

/* ─────────────────────────── helpers ───────────────────────────────── */

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

function buildDefaultLayer(): LayerRow {
  return {
    id:               uid(),
    name:             "Lana de Vidrio",
    thicknessCm:      8,
    thicknessMeters:  0.08,
    conductivityWmk:  0.04,
  };
}

/* ─────────────────────────── sub-componentes ───────────────────────── */

interface ZoneSelectorProps {
  value: number;
  onChange: (v: number) => void;
}

function ZoneSelector({ value, onChange }: ZoneSelectorProps) {
  const [open, setOpen] = useState(false);
  const selected = THERMAL_ZONES.find((z) => z.value === value) ?? THERMAL_ZONES[2];

  return (
    <div className="space-y-2 relative">
      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
        Zona Climática OGUC
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between bg-slate-50 border border-slate-200 rounded-2xl py-4 px-5 text-sm font-black text-engineering-navy hover:border-engineering-red/30 focus:outline-none focus:ring-2 focus:ring-engineering-red/10 transition-all shadow-inner"
      >
        <div className="flex items-center gap-3">
          <MapPin size={13} className="text-engineering-red" />
          <span>{selected.label} — {selected.region}</span>
        </div>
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
            transition={{ duration: 0.15 }}
            className="absolute z-50 top-full mt-2 left-0 right-0 bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden"
          >
            {THERMAL_ZONES.map((zone) => (
              <button
                key={zone.value}
                type="button"
                onClick={() => { onChange(zone.value); setOpen(false); }}
                className={cn(
                  "w-full flex items-center justify-between px-5 py-4 text-left transition-colors",
                  zone.value === value
                    ? "bg-engineering-navy text-white"
                    : "hover:bg-slate-50 text-slate-700"
                )}
              >
                <span className="text-[11px] font-black uppercase tracking-widest">
                  {zone.label}
                </span>
                <span
                  className={cn(
                    "text-[9px] font-bold uppercase tracking-wide",
                    zone.value === value ? "text-white/60" : "text-slate-400"
                  )}
                >
                  {zone.region}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface OrientationSelectorProps {
  value: Orientation;
  onChange: (v: Orientation) => void;
}

function OrientationSelector({ value, onChange }: OrientationSelectorProps) {
  return (
    <div className="space-y-2">
      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
        Orientación Constructiva
      </label>
      <div className="grid grid-cols-4 gap-2">
        {ORIENTATIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all duration-200",
              value === o.value
                ? "bg-engineering-navy text-white border-engineering-navy shadow-lg"
                : "bg-slate-50 text-slate-400 border-slate-200 hover:border-engineering-navy/30 hover:text-engineering-navy"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface LayerRowEditorProps {
  layer: LayerRow;
  index: number;
  total: number;
  onChange: (id: string, field: keyof LayerRow, rawValue: string) => void;
  onRemove: (id: string) => void;
}

function LayerRowEditor({ layer, index, total, onChange, onRemove }: LayerRowEditorProps) {
  const resistance =
    layer.conductivityWmk > 0
      ? (layer.thicknessCm / 100) / layer.conductivityWmk
      : 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="bg-slate-50/70 border border-slate-100 rounded-2xl p-5 group hover:border-slate-200 transition-all"
    >
      <div className="flex items-start gap-4">
        {/* Grip / número */}
        <div className="flex flex-col items-center gap-1 pt-3">
          <GripVertical size={14} className="text-slate-200 group-hover:text-slate-300 transition-colors" />
          <span className="text-[9px] font-black text-slate-300 tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>

        {/* Campos */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Nombre / material */}
          <div className="sm:col-span-1 space-y-1.5 relative">
            <label className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Material
            </label>
            <input
              list={`catalog-${layer.id}`}
              value={layer.name}
              onChange={(e) => onChange(layer.id, "name", e.target.value)}
              placeholder="Ej: Lana de Vidrio"
              className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 text-[11px] font-bold text-engineering-navy outline-none focus:border-engineering-red/40 focus:ring-1 focus:ring-engineering-red/10 transition-all"
            />
            <datalist id={`catalog-${layer.id}`}>
              {MATERIAL_CATALOG.map((m) => (
                <option key={m.name} value={m.name} />
              ))}
            </datalist>
          </div>

          {/* Espesor (cm) */}
          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Espesor <span className="text-slate-300">(cm)</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={0.1}
                step={0.5}
                value={layer.thicknessCm}
                onChange={(e) => onChange(layer.id, "thicknessCm", e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl py-3 pl-4 pr-10 text-[11px] font-bold text-engineering-navy outline-none focus:border-engineering-red/40 focus:ring-1 focus:ring-engineering-red/10 transition-all tabular-nums"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] font-black text-slate-300 uppercase">
                cm
              </span>
            </div>
          </div>

          {/* Lambda (W/mK) */}
          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">
              λ Conductividad <span className="text-slate-300">(W/m·K)</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={0.001}
                step={0.001}
                value={layer.conductivityWmk}
                onChange={(e) => onChange(layer.id, "conductivityWmk", e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl py-3 pl-4 pr-14 text-[11px] font-bold text-engineering-navy outline-none focus:border-engineering-red/40 focus:ring-1 focus:ring-engineering-red/10 transition-all tabular-nums"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] font-black text-slate-300 uppercase">
                W/mK
              </span>
            </div>
          </div>
        </div>

        {/* Resistencia de la capa */}
        <div className="hidden sm:flex flex-col items-end gap-1 pt-2 min-w-[80px]">
          <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">
            R parcial
          </span>
          <span className="text-sm font-black text-engineering-navy tabular-nums">
            {resistance.toFixed(3)}
          </span>
          <span className="text-[8px] font-bold text-slate-300 uppercase">m²K/W</span>
        </div>

        {/* Botón eliminar */}
        <button
          type="button"
          onClick={() => onRemove(layer.id)}
          disabled={total <= 1}
          className="mt-2 p-2 rounded-xl text-slate-300 hover:text-engineering-red hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          title="Eliminar capa"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </motion.div>
  );
}

/* ─────────────────────────── componente principal ──────────────────── */

export default function SimuladorTermico() {
  /* ── estado ── */
  const [layers, setLayers]           = useState<LayerRow[]>([buildDefaultLayer()]);
  const [zone,   setZone]             = useState<number>(3);
  const [orient, setOrient]           = useState<Orientation>("N");

  /* ── mutaciones de capas ── */
  const addLayer = useCallback(() => {
    setLayers((prev) => [...prev, buildDefaultLayer()]);
  }, []);

  const removeLayer = useCallback((id: string) => {
    setLayers((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const updateLayer = useCallback(
    (id: string, field: keyof LayerRow, rawValue: string) => {
      setLayers((prev) =>
        prev.map((l) => {
          if (l.id !== id) return l;

          if (field === "name") {
            // Autorrelleno de lambda desde catálogo al seleccionar nombre
            const cat = MATERIAL_CATALOG.find((m) => m.name === rawValue);
            return {
              ...l,
              name:            rawValue,
              conductivityWmk: cat ? cat.conductivityWmk : l.conductivityWmk,
            };
          }
          if (field === "thicknessCm") {
            const cm = parseFloat(rawValue) || 0;
            return { ...l, thicknessCm: cm, thicknessMeters: cm / 100 };
          }
          if (field === "conductivityWmk") {
            return { ...l, conductivityWmk: parseFloat(rawValue) || 0 };
          }
          return l;
        })
      );
    },
    []
  );

  /* ── cálculo reactivo ── */
  const result = useMemo<ThermalResult | null>(() => {
    const validLayers: MaterialLayer[] = layers
      .map((l) => ({
        name:              l.name.trim() || "Sin nombre",
        thicknessMeters:   l.thicknessCm / 100,
        conductivityWmk:   l.conductivityWmk,
      }))
      .filter((l) => l.thicknessMeters > 0 && l.conductivityWmk > 0);

    if (validLayers.length === 0) return null;

    const input: ThermalAuditInput = {
      layers:      validLayers,
      thermalZone: zone,
      orientation: orient,
    };
    return ThermalEngine.audit(input);
  }, [layers, zone, orient]);

  /* ── vista ── */
  return (
    <div className="space-y-8">
      <EngineeringCard
        title="Simulador Térmico OGUC"
        subtitle="Transmitancia de Envolvente // OGUC_THERMAL_ENGINE V1.8"
        variant="red"
        status={
          result
            ? result.isCompliant
              ? "CUMPLE MINVU"
              : "NO CUMPLE MINVU"
            : "EN ESPERA"
        }
      >
        <div className="space-y-10">

          {/* Configuración de zona y orientación */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <ZoneSelector value={zone} onChange={setZone} />
            <OrientationSelector value={orient} onChange={setOrient} />
          </div>

          {/* Separador */}
          <div className="h-px bg-gradient-to-r from-transparent via-slate-100 to-transparent" />

          {/* Gestor de capas */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Layers size={16} className="text-engineering-navy" />
                <span className="text-[11px] font-black text-engineering-navy uppercase tracking-widest">
                  Capas del Elemento Constructivo
                </span>
                <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-3 py-1 rounded-full uppercase tracking-widest">
                  {layers.length} {layers.length === 1 ? "capa" : "capas"}
                </span>
              </div>
              <button
                type="button"
                onClick={addLayer}
                className="flex items-center gap-2 px-5 py-2.5 bg-engineering-navy text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-engineering-red transition-colors shadow-lg hover:shadow-engineering-red/20"
              >
                <Plus size={13} />
                Añadir Capa
              </button>
            </div>

            {/* Lista de capas */}
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {layers.map((layer, idx) => (
                  <LayerRowEditor
                    key={layer.id}
                    layer={layer}
                    index={idx}
                    total={layers.length}
                    onChange={updateLayer}
                    onRemove={removeLayer}
                  />
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Separador */}
          <div className="h-px bg-gradient-to-r from-transparent via-slate-100 to-transparent" />

          {/* Resultados del cálculo */}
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
                      <div className="p-2.5 bg-red-50 rounded-xl text-engineering-red">
                        <Thermometer size={18} />
                      </div>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
                        Resistencia Total
                      </span>
                    </div>
                    <DataMetric
                      label="RT — Resistencia Térmica"
                      value={result.totalResistanceR.toFixed(3)}
                      unit="m²K/W"
                      subValue="RT = Rsi + Σ(e/λ) + Rse"
                    />
                  </TechnicalGlass>

                  <TechnicalGlass className="p-8">
                    <div className="flex items-center gap-3 mb-5">
                      <div
                        className={cn(
                          "p-2.5 rounded-xl",
                          result.isCompliant
                            ? "bg-green-50 text-green-600"
                            : "bg-red-50 text-engineering-red"
                        )}
                      >
                        {result.isCompliant ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <AlertTriangle size={18} />
                        )}
                      </div>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
                        Transmitancia U
                      </span>
                    </div>
                    <DataMetric
                      label="Transmitancia Térmica (U)"
                      value={result.transmitanciaU.toFixed(3)}
                      unit="W/m²K"
                      subValue={`U = 1 / RT`}
                    />
                  </TechnicalGlass>

                  <TechnicalGlass className="p-8">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="p-2.5 bg-slate-50 rounded-xl text-slate-400">
                        <MapPin size={18} />
                      </div>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.25em]">
                        Límite MINVU
                      </span>
                    </div>
                    <DataMetric
                      label={`U-Límite Zona ${zone} (Techumbres)`}
                      value={result.uLimit.toFixed(2)}
                      unit="W/m²K"
                      subValue="OGUC Art. 4.1.10"
                    />
                  </TechnicalGlass>
                </div>

                {/* Barra de progreso normativo */}
                <HUDFrame title="Comparativa U vs. U-Límite MINVU">
                  <div className="space-y-4 pt-2">
                    <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest">
                      <span className="text-slate-400">U Calculado</span>
                      <span
                        className={cn(
                          result.isCompliant ? "text-green-600" : "text-engineering-red"
                        )}
                      >
                        {result.transmitanciaU.toFixed(3)} W/m²K
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.min(
                            (result.transmitanciaU / (result.uLimit * 2)) * 100,
                            100
                          )}%`,
                        }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className={cn(
                          "h-full rounded-full",
                          result.isCompliant
                            ? "bg-gradient-to-r from-green-400 to-green-500"
                            : "bg-gradient-to-r from-engineering-red to-red-600"
                        )}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-widest">
                      <span className="text-slate-300">0.00</span>
                      <span className="text-slate-400">
                        Límite: {result.uLimit.toFixed(2)} W/m²K
                      </span>
                    </div>
                  </div>
                </HUDFrame>

                {/* Panel de cumplimiento normativo */}
                <div
                  className={cn(
                    "rounded-[2rem] border p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 transition-all duration-500",
                    result.isCompliant
                      ? "bg-green-50 border-green-100"
                      : "bg-red-50 border-red-100"
                  )}
                >
                  <div className="flex items-center gap-5">
                    {result.isCompliant ? (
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
                          result.isCompliant
                            ? "text-green-700"
                            : "text-engineering-red"
                        )}
                      >
                        {result.isCompliant
                          ? `Elemento cumple la Zona ${zone} — MINVU OGUC`
                          : `Excede transmitancia para Zona ${zone} — Revisar diseño`}
                      </p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                        {result.normativeReference}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={result.isCompliant ? "CUMPLE OGUC" : "NO CUMPLE"}
                    variant={result.isCompliant ? "green" : "red"}
                  />
                </div>

                {/* Advertencias detalladas */}
                {result.warnings.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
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
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <div className="w-20 h-20 rounded-[2rem] bg-slate-50 border border-slate-100 flex items-center justify-center mb-6">
                  <Thermometer size={32} className="text-slate-200" />
                </div>
                <p className="text-[11px] font-black text-slate-300 uppercase tracking-[0.5em]">
                  Añade capas con espesor y conductividad
                </p>
                <p className="text-[9px] font-bold text-slate-200 uppercase tracking-widest mt-2">
                  OGUC // Motor Térmico activo
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Nota normativa */}
          <div className="flex items-start gap-4 p-6 bg-red-50/60 border border-red-100 rounded-2xl">
            <Info size={14} className="text-engineering-red mt-0.5 shrink-0" />
            <p className="text-[9px] font-bold text-engineering-red uppercase leading-relaxed tracking-[0.15em]">
              Motor OGUC V1.8 — Los cálculos aplican la fórmula de resistencias en serie con
              resistencias superficiales fijas Rsi = 0.12 m²K/W (interior) y Rse = 0.04 m²K/W
              (exterior). Límites aplicados corresponden a Techumbres según el Art. 4.1.10.
              Consulte siempre con un profesional competente. Referencia: OGUC MINVU Chile.
            </p>
          </div>
        </div>
      </EngineeringCard>
    </div>
  );
}
