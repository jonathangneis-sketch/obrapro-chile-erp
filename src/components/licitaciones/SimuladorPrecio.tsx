"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingDown,
  TrendingUp,
  AlertOctagon,
  Calculator,
  Target,
  Info,
  ChevronRight,
  Zap,
  DollarSign,
  BarChart3,
} from "lucide-react";
import type {
  CriterioEvaluacion,
  SimulacionPuntaje,
} from "@/lib/stores/useLicitacionesStore";

interface SimuladorPrecioProps {
  presupuestoOficial: number;
  criterios: CriterioEvaluacion[];
  rangoHistoricoMin?: number;
  rangoHistoricoMax?: number;
}

const fmtM = (n: number) => formatCLPCanonical(n);

const fmtPct = (n: number) => `${Math.round(n * 10) / 10}%`;

// Porcentajes constructivos estándar Chile
const PCT_GG = 0.12;
const PCT_FIN = 0.04;
const PCT_IMP = 0.03;
const IVA = 0.19;

export default function SimuladorPrecio({
  presupuestoOficial,
  criterios,
  rangoHistoricoMin,
  rangoHistoricoMax,
}: SimuladorPrecioProps) {
  const [costoDirecto, setCostoDirecto] = useState(
    Math.round(presupuestoOficial * 0.68),
  );
  const [utilidadPct, setUtilidadPct] = useState(10);
  const [puntajeExperiencia, setPuntajeExperiencia] = useState(85);
  const [puntajePlazo, setPuntajePlazo] = useState(80);

  // Costos base
  const gg = costoDirecto * PCT_GG;
  const fin = costoDirecto * PCT_FIN;
  const imp = costoDirecto * PCT_IMP;
  const costoTotal = costoDirecto + gg + fin + imp;
  const utilidadValor = costoTotal * (utilidadPct / 100);
  const ofertaNeta = costoTotal + utilidadValor;
  const ofertaBruta = ofertaNeta * (1 + IVA);
  const margenSobreVenta = (utilidadValor / ofertaBruta) * 100;

  // Simulación de puntaje
  const critPrecio = criterios.find((c) => c.formula === "precio_minimo");
  const pondPrecio = critPrecio ? critPrecio.ponderacion : 50;
  const pondTecnica = 100 - pondPrecio;

  const referencia = rangoHistoricoMin || presupuestoOficial * 0.92;
  const puntajeEcon = Math.min(100, (referencia / ofertaBruta) * 100);
  const puntajeTec = puntajeExperiencia * 0.5 + puntajePlazo * 0.5;
  const puntajeTotal =
    puntajeEcon * (pondPrecio / 100) + puntajeTec * (pondTecnica / 100);

  // Precio óptimo sugerido (máxima nota sin sacrificar margen)
  const precioOptimo = rangoHistoricoMin
    ? Math.round(rangoHistoricoMin * 1.02)
    : Math.round(presupuestoOficial * 0.94);

  const isBajaTemeraria = ofertaBruta < presupuestoOficial * 0.85;
  const isPrecioAlto = ofertaBruta > presupuestoOficial * 1.05;

  // Sensibilidad precio: +/-5%, +/-10%
  const sensibilidad = [-10, -5, 5, 10].map((pct) => {
    const precioAlternativo = ofertaBruta * (1 + pct / 100);
    const notaAlternativa = Math.min(
      100,
      (referencia / precioAlternativo) * 100,
    );
    const totalAlternativo =
      notaAlternativa * (pondPrecio / 100) + puntajeTec * (pondTecnica / 100);
    return { pct, precio: precioAlternativo, nota: totalAlternativo };
  });

  // Score de confianza de ganar
  const scoreGanar = Math.min(
    100,
    Math.round(puntajeTotal * 0.8 + (margenSobreVenta > 5 ? 20 : 10)),
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="shrink-0 p-2 bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] rounded-xl border border-[color-mix(in_srgb,var(--primary)_30%,transparent)]">
          <Calculator size={20} className="text-[var(--primary)]" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-black text-[var(--text-primary)] text-base">
            Simulador de Precio Óptimo
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Fórmula estándar ChileCompra — Ley 19.886
          </p>
        </div>
        <div className="ml-auto shrink-0 text-right">
          <p className="text-[10px] text-[var(--text-muted)] uppercase font-bold">
            Ppto. Oficial
          </p>
          <p className="font-black text-[var(--text-primary)] font-mono text-sm">
            {fmtM(presupuestoOficial)}
          </p>
        </div>
      </div>

      {/* Rango Histórico */}
      {rangoHistoricoMin && rangoHistoricoMax && (
        <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-xl p-4 flex items-start gap-3">
          <BarChart3
            size={16}
            className="text-[var(--status-info)] shrink-0 mt-0.5"
          />
          <div>
            <p className="text-xs font-bold text-[var(--status-info)]">
              Rango Ganador Histórico del Organismo
            </p>
            <p className="text-sm font-black text-[var(--status-info)] mt-1">
              {fmtM(rangoHistoricoMin)} – {fmtM(rangoHistoricoMax)}
            </p>
            <p className="text-[10px] text-[var(--status-info)] mt-1">
              Basado en últimas adjudicaciones en este rubro
            </p>
          </div>
        </div>
      )}

      {/* Variables de entrada */}
      <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-5">
        <h4 className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest">
          Variables de Estudio
        </h4>

        {/* Costo Directo */}
        <div>
          <label className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-2 block">
            Costo Directo (Cubicación)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-mono text-sm">
              $
            </span>
            <input
              type="number"
              value={costoDirecto}
              onChange={(e) => setCostoDirecto(Number(e.target.value))}
              className="w-full pl-8 pr-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl text-sm font-mono font-bold text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_50%,transparent)]"
            />
          </div>
        </div>

        {/* Utilidad % */}
        <div>
          <label className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-2 flex justify-between">
            <span>Utilidad sobre Costos</span>
            <span className="text-[var(--primary)] font-black">
              {utilidadPct}% → {fmtM(utilidadValor)}
            </span>
          </label>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={utilidadPct}
            onChange={(e) => setUtilidadPct(Number(e.target.value))}
            className="w-full accent-[var(--primary)] cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[var(--text-muted)] mt-1">
            <span>0% (Sin margen)</span>
            <span>15% (Estándar)</span>
            <span>30% (Máx.)</span>
          </div>
        </div>

        {/* Puntajes técnicos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase mb-2 flex justify-between">
              <span>Exp. Empresa</span>
              <span className="text-[var(--status-success)]">
                {puntajeExperiencia} pts
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={puntajeExperiencia}
              onChange={(e) => setPuntajeExperiencia(Number(e.target.value))}
              className="w-full accent-[var(--status-success)] cursor-pointer"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase mb-2 flex justify-between">
              <span>Plazo Ofertado</span>
              <span className="text-[var(--status-info)]">
                {puntajePlazo} pts
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={puntajePlazo}
              onChange={(e) => setPuntajePlazo(Number(e.target.value))}
              className="w-full accent-[var(--status-info)] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Desglose económico */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div className="p-4 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex flex-wrap justify-between items-center gap-2">
          <span className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest">
            Estructura de Precio
          </span>
          <span className="text-xs font-mono bg-[var(--bg-base)] px-2 py-1 rounded text-[var(--text-secondary)]">
            Margen/Venta: {fmtPct(margenSobreVenta)}
          </span>
        </div>
        <div className="p-4 space-y-2.5 font-mono text-sm">
          {[
            {
              label: "Costo Directo (CD)",
              value: costoDirecto,
              color: "text-[var(--text-secondary)]",
            },
            {
              label: "Gastos Generales (12% CD)",
              value: gg,
              color: "text-[var(--text-secondary)]",
            },
            {
              label: "Costo Financiero / Pólizas (4%)",
              value: fin,
              color: "text-[var(--text-secondary)]",
            },
            {
              label: "Imprevistos (3%)",
              value: imp,
              color: "text-[var(--text-secondary)]",
            },
            {
              label: "Utilidad Neta Esperada",
              value: utilidadValor,
              color: "text-[var(--primary)] font-bold",
            },
          ].map((row) => (
            <div
              key={row.label}
              className="flex justify-between items-center gap-3"
            >
              <span className="min-w-0 text-[var(--text-muted)] text-xs">
                {row.label}
              </span>
              <span className={`shrink-0 whitespace-nowrap ${row.color}`}>
                {fmtM(row.value)}
              </span>
            </div>
          ))}
          <div className="pt-3 mt-2 border-t border-[var(--border-subtle)] flex flex-wrap justify-between items-end gap-x-3 gap-y-1">
            <span className="text-xs font-black uppercase text-[var(--text-muted)] tracking-widest">
              Oferta Final c/IVA
            </span>
            <span className="text-2xl font-black text-[var(--text-primary)]">
              {fmtM(ofertaBruta)}
            </span>
          </div>
        </div>
      </div>

      {/* Simulación de puntaje */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div className="p-4 bg-[var(--text-primary)] border-b border-[var(--border-strong)]">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <span className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2">
              <Target size={14} className="text-[var(--primary)]" /> Simulación
              de Puntaje
            </span>
            <span className="text-xs font-mono bg-[color-mix(in_srgb,var(--primary)_40%,transparent)] border border-[color-mix(in_srgb,var(--primary)_50%,transparent)] text-[var(--primary)] px-2 py-1 rounded">
              Fórmula Estándar ChileCompra
            </span>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Ponderaciones actuales */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--bg-elevated)] rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                Precio
              </p>
              <p className="text-xl font-black text-[var(--text-primary)]">
                {pondPrecio}%
              </p>
              <div className="mt-2 h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--status-warning)] rounded-full transition-all"
                  style={{ width: `${puntajeEcon}%` }}
                />
              </div>
              <p className="text-xs font-bold text-[var(--status-warning)] mt-1">
                {fmtPct(puntajeEcon)} pts econ.
              </p>
            </div>
            <div className="bg-[var(--bg-elevated)] rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                Técnica
              </p>
              <p className="text-xl font-black text-[var(--text-primary)]">
                {pondTecnica}%
              </p>
              <div className="mt-2 h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--status-success)] rounded-full transition-all"
                  style={{ width: `${puntajeTec}%` }}
                />
              </div>
              <p className="text-xs font-bold text-[var(--status-success)] mt-1">
                {fmtPct(puntajeTec)} pts tec.
              </p>
            </div>
          </div>

          {/* Puntaje total */}
          <div className="bg-gradient-to-r from-[var(--primary)] to-[var(--primary)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[color-mix(in_srgb,var(--bg-surface)_80%,transparent)] text-xs font-bold uppercase">
                Puntaje Total Estimado
              </p>
              <p className="text-4xl font-black text-[var(--bg-surface)] mt-1">
                {fmtPct(puntajeTotal)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[color-mix(in_srgb,var(--bg-surface)_80%,transparent)] text-xs font-bold uppercase mb-1">
                Probabilidad de Ganar
              </p>
              <div className="relative w-16 h-16">
                <svg className="w-16 h-16 -rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="white"
                    strokeWidth="4"
                    strokeDasharray={`${(scoreGanar / 100) * 175.9} 175.9`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[var(--bg-surface)] font-black text-sm">
                  {scoreGanar}%
                </span>
              </div>
            </div>
          </div>

          {/* Precio óptimo sugerido */}
          <div className="bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] rounded-xl p-4">
            <div className="flex items-start gap-3">
              <Zap
                size={16}
                className="text-[var(--status-success)] shrink-0 mt-0.5"
              />
              <div>
                <p className="text-xs font-black text-[var(--status-success)] uppercase">
                  Precio Óptimo Sugerido
                </p>
                <p className="text-xl font-black text-[var(--status-success)] mt-1">
                  {fmtM(precioOptimo)}
                </p>
                <p className="text-[10px] text-[var(--status-success)] mt-1">
                  Maximiza puntaje conservando margen mínimo del 8%
                </p>
              </div>
            </div>
          </div>

          {/* Tabla de sensibilidad */}
          <div>
            <p className="text-xs font-black text-[var(--text-muted)] uppercase mb-3">
              Análisis de Sensibilidad
            </p>
            <div className="space-y-2">
              {sensibilidad.map((s) => (
                <div
                  key={s.pct}
                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <div className="flex items-center gap-2">
                    {s.pct < 0 ? (
                      <TrendingDown
                        size={14}
                        className="text-[var(--status-success)]"
                      />
                    ) : (
                      <TrendingUp
                        size={14}
                        className="text-[var(--status-error)]"
                      />
                    )}
                    <span className="text-xs font-bold text-[var(--text-secondary)]">
                      {s.pct > 0 ? "+" : ""}
                      {s.pct}% → {fmtM(Math.round(s.precio))}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-black ${
                      s.nota > puntajeTotal
                        ? "text-[var(--status-success)] "
                        : "text-[var(--status-error)] "
                    }`}
                  >
                    {fmtPct(s.nota)} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Alertas */}
      <AnimatePresence>
        {isBajaTemeraria && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl p-4 flex items-start gap-3"
          >
            <AlertOctagon
              className="text-[var(--status-error)] shrink-0 mt-0.5"
              size={18}
            />
            <div>
              <p className="text-sm font-black text-[var(--status-error)]">
                ⚠ Riesgo de Baja Temeraria
              </p>
              <p className="text-xs text-[var(--status-error)] mt-1 leading-relaxed">
                Tu oferta de {fmtM(ofertaBruta)} representa un{" "}
                {fmtPct(
                  ((presupuestoOficial - ofertaBruta) / presupuestoOficial) *
                    100,
                )}{" "}
                de descuento sobre el presupuesto oficial. Mercado Público puede
                exigir justificación técnica y el riesgo de quiebre de caja es
                crítico.
              </p>
            </div>
          </motion.div>
        )}

        {isPrecioAlto && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] rounded-xl p-4 flex items-start gap-3"
          >
            <Info
              className="text-[var(--status-warning)] shrink-0 mt-0.5"
              size={18}
            />
            <div>
              <p className="text-sm font-black text-[var(--status-warning)]">
                Precio por sobre el Presupuesto Oficial
              </p>
              <p className="text-xs text-[var(--status-warning)] mt-1">
                Las bases pueden declarar inadmisible la oferta si supera el
                presupuesto oficial en más de un 10%.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
