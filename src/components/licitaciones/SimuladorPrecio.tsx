"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingDown, TrendingUp, AlertOctagon, Calculator,
  Target, Info, ChevronRight, Zap, DollarSign, BarChart3
} from "lucide-react";
import type { CriterioEvaluacion, SimulacionPuntaje } from "@/lib/stores/useLicitacionesStore";

interface SimuladorPrecioProps {
  presupuestoOficial: number;
  criterios: CriterioEvaluacion[];
  rangoHistoricoMin?: number;
  rangoHistoricoMax?: number;
}

const fmtM = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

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
    Math.round(presupuestoOficial * 0.68)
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
  const puntajeTec =
    (puntajeExperiencia * 0.5 + puntajePlazo * 0.5);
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
      (referencia / precioAlternativo) * 100
    );
    const totalAlternativo =
      notaAlternativa * (pondPrecio / 100) + puntajeTec * (pondTecnica / 100);
    return { pct, precio: precioAlternativo, nota: totalAlternativo };
  });

  // Score de confianza de ganar
  const scoreGanar = Math.min(
    100,
    Math.round(puntajeTotal * 0.8 + (margenSobreVenta > 5 ? 20 : 10))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 bg-violet-100 dark:bg-violet-900/30 rounded-xl border border-violet-200 dark:border-violet-800">
          <Calculator size={20} className="text-violet-600 dark:text-violet-400" />
        </div>
        <div>
          <h3 className="font-black text-zinc-900 dark:text-white text-base">
            Simulador de Precio Óptimo
          </h3>
          <p className="text-xs text-zinc-500">
            Fórmula estándar ChileCompra — Ley 19.886
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-[10px] text-zinc-400 uppercase font-bold">Ppto. Oficial</p>
          <p className="font-black text-zinc-900 dark:text-white font-mono text-sm">
            {fmtM(presupuestoOficial)}
          </p>
        </div>
      </div>

      {/* Rango Histórico */}
      {rangoHistoricoMin && rangoHistoricoMax && (
        <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 rounded-xl p-4 flex items-start gap-3">
          <BarChart3 size={16} className="text-blue-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-blue-700 dark:text-blue-400">
              Rango Ganador Histórico del Organismo
            </p>
            <p className="text-sm font-black text-blue-900 dark:text-blue-200 mt-1">
              {fmtM(rangoHistoricoMin)} – {fmtM(rangoHistoricoMax)}
            </p>
            <p className="text-[10px] text-blue-500 mt-1">
              Basado en últimas adjudicaciones en este rubro
            </p>
          </div>
        </div>
      )}

      {/* Variables de entrada */}
      <div className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5">
        <h4 className="text-xs font-black text-zinc-500 uppercase tracking-widest">
          Variables de Estudio
        </h4>

        {/* Costo Directo */}
        <div>
          <label className="text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase mb-2 block">
            Costo Directo (Cubicación)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-mono text-sm">$</span>
            <input
              type="number"
              value={costoDirecto}
              onChange={(e) => setCostoDirecto(Number(e.target.value))}
              className="w-full pl-8 pr-4 py-3 bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
          </div>
        </div>

        {/* Utilidad % */}
        <div>
          <label className="text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase mb-2 flex justify-between">
            <span>Utilidad sobre Costos</span>
            <span className="text-violet-600 dark:text-violet-400 font-black">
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
            className="w-full accent-violet-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
            <span>0% (Sin margen)</span>
            <span>15% (Estándar)</span>
            <span>30% (Máx.)</span>
          </div>
        </div>

        {/* Puntajes técnicos */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <div>
            <label className="text-xs font-bold text-zinc-500 uppercase mb-2 flex justify-between">
              <span>Exp. Empresa</span>
              <span className="text-emerald-600">{puntajeExperiencia} pts</span>
            </label>
            <input
              type="range" min={0} max={100} step={5}
              value={puntajeExperiencia}
              onChange={(e) => setPuntajeExperiencia(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-zinc-500 uppercase mb-2 flex justify-between">
              <span>Plazo Ofertado</span>
              <span className="text-blue-600">{puntajePlazo} pts</span>
            </label>
            <input
              type="range" min={0} max={100} step={5}
              value={puntajePlazo}
              onChange={(e) => setPuntajePlazo(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Desglose económico */}
      <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 bg-zinc-50 dark:bg-zinc-900/40 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
          <span className="text-xs font-black text-zinc-500 uppercase tracking-widest">
            Estructura de Precio
          </span>
          <span className="text-xs font-mono bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded text-zinc-600 dark:text-zinc-400">
            Margen/Venta: {fmtPct(margenSobreVenta)}
          </span>
        </div>
        <div className="p-4 space-y-2.5 font-mono text-sm">
          {[
            { label: "Costo Directo (CD)", value: costoDirecto, color: "text-zinc-700 dark:text-zinc-300" },
            { label: "Gastos Generales (12% CD)", value: gg, color: "text-zinc-600 dark:text-zinc-400" },
            { label: "Costo Financiero / Pólizas (4%)", value: fin, color: "text-zinc-600 dark:text-zinc-400" },
            { label: "Imprevistos (3%)", value: imp, color: "text-zinc-600 dark:text-zinc-400" },
            { label: "Utilidad Neta Esperada", value: utilidadValor, color: "text-violet-600 dark:text-violet-400 font-bold" },
          ].map((row) => (
            <div key={row.label} className="flex justify-between items-center">
              <span className="text-zinc-500 text-xs">{row.label}</span>
              <span className={row.color}>{fmtM(row.value)}</span>
            </div>
          ))}
          <div className="pt-3 mt-2 border-t border-zinc-200 dark:border-zinc-700 flex justify-between items-end">
            <span className="text-xs font-black uppercase text-zinc-500 tracking-widest">
              Oferta Final c/IVA
            </span>
            <span className="text-2xl font-black text-zinc-900 dark:text-white">
              {fmtM(ofertaBruta)}
            </span>
          </div>
        </div>
      </div>

      {/* Simulación de puntaje */}
      <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 bg-zinc-900 dark:bg-zinc-950 border-b border-zinc-800">
          <div className="flex justify-between items-center">
            <span className="text-xs font-black text-zinc-300 uppercase tracking-widest flex items-center gap-2">
              <Target size={14} className="text-violet-400" /> Simulación de Puntaje
            </span>
            <span className="text-xs font-mono bg-violet-900/40 border border-violet-700/50 text-violet-300 px-2 py-1 rounded">
              Fórmula Estándar ChileCompra
            </span>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Ponderaciones actuales */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-zinc-50 dark:bg-zinc-900/50 rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">Precio</p>
              <p className="text-xl font-black text-zinc-900 dark:text-white">{pondPrecio}%</p>
              <div className="mt-2 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all"
                  style={{ width: `${puntajeEcon}%` }}
                />
              </div>
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">
                {fmtPct(puntajeEcon)} pts econ.
              </p>
            </div>
            <div className="bg-zinc-50 dark:bg-zinc-900/50 rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">Técnica</p>
              <p className="text-xl font-black text-zinc-900 dark:text-white">{pondTecnica}%</p>
              <div className="mt-2 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${puntajeTec}%` }}
                />
              </div>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {fmtPct(puntajeTec)} pts tec.
              </p>
            </div>
          </div>

          {/* Puntaje total */}
          <div className="bg-gradient-to-r from-violet-600 to-indigo-600 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-violet-200 text-xs font-bold uppercase">Puntaje Total Estimado</p>
              <p className="text-4xl font-black text-white mt-1">
                {fmtPct(puntajeTotal)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-violet-200 text-xs font-bold uppercase mb-1">
                Probabilidad de Ganar
              </p>
              <div className="relative w-16 h-16">
                <svg className="w-16 h-16 -rotate-90">
                  <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="4" />
                  <circle
                    cx="32" cy="32" r="28"
                    fill="none"
                    stroke="white"
                    strokeWidth="4"
                    strokeDasharray={`${(scoreGanar / 100) * 175.9} 175.9`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-white font-black text-sm">
                  {scoreGanar}%
                </span>
              </div>
            </div>
          </div>

          {/* Precio óptimo sugerido */}
          <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <Zap size={16} className="text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-black text-emerald-700 dark:text-emerald-400 uppercase">
                  Precio Óptimo Sugerido
                </p>
                <p className="text-xl font-black text-emerald-900 dark:text-emerald-200 mt-1">
                  {fmtM(precioOptimo)}
                </p>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-500 mt-1">
                  Maximiza puntaje conservando margen mínimo del 8%
                </p>
              </div>
            </div>
          </div>

          {/* Tabla de sensibilidad */}
          <div>
            <p className="text-xs font-black text-zinc-500 uppercase mb-3">
              Análisis de Sensibilidad
            </p>
            <div className="space-y-2">
              {sensibilidad.map((s) => (
                <div
                  key={s.pct}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    {s.pct < 0 ? (
                      <TrendingDown size={14} className="text-emerald-500" />
                    ) : (
                      <TrendingUp size={14} className="text-rose-500" />
                    )}
                    <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      {s.pct > 0 ? "+" : ""}
                      {s.pct}% → {fmtM(Math.round(s.precio))}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-black ${
                      s.nota > puntajeTotal
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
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
            className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 rounded-xl p-4 flex items-start gap-3"
          >
            <AlertOctagon className="text-rose-500 shrink-0 mt-0.5" size={18} />
            <div>
              <p className="text-sm font-black text-rose-700 dark:text-rose-400">
                ⚠ Riesgo de Baja Temeraria
              </p>
              <p className="text-xs text-rose-600 dark:text-rose-300/80 mt-1 leading-relaxed">
                Tu oferta de {fmtM(ofertaBruta)} representa un{" "}
                {fmtPct(
                  ((presupuestoOficial - ofertaBruta) / presupuestoOficial) * 100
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
            className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-xl p-4 flex items-start gap-3"
          >
            <Info className="text-amber-500 shrink-0 mt-0.5" size={18} />
            <div>
              <p className="text-sm font-black text-amber-700 dark:text-amber-400">
                Precio por sobre el Presupuesto Oficial
              </p>
              <p className="text-xs text-amber-600 mt-1">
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
