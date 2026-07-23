"use client";

import React, { useState, useMemo } from "react";
import { Beaker, Triangle, CheckCircle2, XCircle, Info } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface AtterbergState {
  ll: string;
  lp: string;
}

interface ProctorState {
  densidadMaxima: string;
  humedadOptima: string;
  densidadCampo: string;
  humedadCampo: string;
}

function clasificacionSuelo(ll: number, ip: number): string {
  if (ip === 0) return "NP — No Plástico (Arena / Grava)";
  if (ip < 7) return "CL-ML — Limo-Arcilla Baja Plasticidad";
  if (ll < 50) {
    if (ip < 0.73 * (ll - 20)) return "ML — Limo de Baja Plasticidad";
    return ip > 7 ? "CL — Arcilla de Baja Plasticidad" : "ML";
  }
  if (ip < 0.73 * (ll - 20)) return "MH — Limo de Alta Plasticidad";
  return "CH — Arcilla de Alta Plasticidad";
}

export default function PanelMecanicaSuelos() {
  const [atterberg, setAtterberg] = useState<AtterbergState>({ ll: "", lp: "" });
  const [proctor, setProctor] = useState<ProctorState>({
    densidadMaxima: "",
    humedadOptima: "",
    densidadCampo: "",
    humedadCampo: "",
  });

  const derivados = useMemo(() => {
    const ll = parseFloat(atterberg.ll);
    const lp = parseFloat(atterberg.lp);
    const dMax = parseFloat(proctor.densidadMaxima);
    const hOpt = parseFloat(proctor.humedadOptima);
    const dCamp = parseFloat(proctor.densidadCampo);
    const hCamp = parseFloat(proctor.humedadCampo);

    const ipValido = !isNaN(ll) && !isNaN(lp) && ll > lp;
    const ip = ipValido ? ll - lp : null;
    const clase = ipValido ? clasificacionSuelo(ll, ip!) : null;

    const compactacion =
      !isNaN(dMax) && !isNaN(dCamp) && dMax > 0 ? (dCamp / dMax) * 100 : null;

    const deltaH = !isNaN(hOpt) && !isNaN(hCamp) ? hCamp - hOpt : null;

    const cumpleCompactacion = compactacion !== null ? compactacion >= 95 : null;

    return { ip, clase, compactacion, deltaH, cumpleCompactacion };
  }, [atterberg, proctor]);

  const inputClasses =
    "w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl px-4 py-2.5 text-[13px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all placeholder:text-[var(--text-muted)] placeholder:font-normal tabular-nums";
  const labelClasses =
    "block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1";

  return (
    <div className="space-y-6">
      {/* ── Límites de Atterberg ── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 md:p-8 shadow-sm">
        <div className="mb-6 border-b border-[var(--border-default)] pb-4">
          <h3 className="text-[15px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            Límites de Atterberg
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Clasificación USCS / ASTM D4318 · NCh 1517
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className={labelClasses}>Límite Líquido (LL)</label>
            <div className="relative">
              <input
                type="number"
                min={0}
                step={0.1}
                value={atterberg.ll}
                onChange={(e) => setAtterberg((p) => ({ ...p, ll: e.target.value }))}
                placeholder="Ej: 42.5"
                className={inputClasses}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--text-muted)]">
                %
              </span>
            </div>
          </div>

          <div>
            <label className={labelClasses}>Límite Plástico (LP)</label>
            <div className="relative">
              <input
                type="number"
                min={0}
                step={0.1}
                value={atterberg.lp}
                onChange={(e) => setAtterberg((p) => ({ ...p, lp: e.target.value }))}
                placeholder="Ej: 18.3"
                className={inputClasses}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--text-muted)]">
                %
              </span>
            </div>
          </div>
        </div>

        {derivados.ip !== null && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 pt-6 border-t border-[var(--border-default)]"
          >
            <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl">
              <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1">
                Índice de Plasticidad (IP)
              </p>
              <p className="text-2xl font-bold text-[var(--text-primary)]">
                {derivados.ip.toFixed(1)}
                <span className="text-lg text-[var(--text-muted)] ml-1">%</span>
              </p>
            </div>
            <div className="md:col-span-2 p-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl">
              <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1">
                Clasificación USCS
              </p>
              <p className="text-lg font-bold text-[var(--text-primary)]">
                {derivados.clase}
              </p>
            </div>
          </motion.div>
        )}
      </div>

      {/* ── Proctor Modificado + Cono de Arena ── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 md:p-8 shadow-sm">
        <div className="mb-6 border-b border-[var(--border-default)] pb-4 flex justify-between items-start">
          <div>
            <h3 className="text-[15px] font-bold text-[var(--text-primary)] flex items-center gap-2">
              Compactación — Proctor / Cono de Arena
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Vol. 5 Manual Carreteras MOP / ASTM D1557 · NCh 1534
            </p>
          </div>
          {derivados.cumpleCompactacion !== null && (
            <div
              className={cn(
                "px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider",
                derivados.cumpleCompactacion
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-red-100 text-red-700",
              )}
            >
              {derivados.cumpleCompactacion ? "Cumple" : "No Cumple"}
            </div>
          )}
        </div>

        <div className="space-y-8">
          <div>
            <p className="text-[12px] font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
              <Beaker size={14} className="text-[var(--text-secondary)]" /> Laboratorio
              (Proctor Modificado)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className={labelClasses}>Densidad Seca Máxima</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.001}
                    value={proctor.densidadMaxima}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, densidadMaxima: e.target.value }))
                    }
                    placeholder="Ej: 1.986"
                    className={inputClasses}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--text-muted)]">
                    gr/cm³
                  </span>
                </div>
              </div>
              <div>
                <label className={labelClasses}>Humedad Óptima (h.ó.)</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={proctor.humedadOptima}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, humedadOptima: e.target.value }))
                    }
                    placeholder="Ej: 11.4"
                    className={inputClasses}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--text-muted)]">
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[12px] font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
              <Triangle size={14} className="text-[var(--text-secondary)]" /> Terreno (Cono
              de Arena)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className={labelClasses}>Densidad Seca en Terreno</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.001}
                    value={proctor.densidadCampo}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, densidadCampo: e.target.value }))
                    }
                    placeholder="Ej: 1.924"
                    className={inputClasses}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--text-muted)]">
                    gr/cm³
                  </span>
                </div>
              </div>
              <div>
                <label className={labelClasses}>Humedad Natural Terreno</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={proctor.humedadCampo}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, humedadCampo: e.target.value }))
                    }
                    placeholder="Ej: 12.8"
                    className={inputClasses}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--text-muted)]">
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          {derivados.compactacion !== null && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-8 pt-6 border-t border-[var(--border-default)] space-y-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl">
                  <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1">
                    % Compactación
                  </p>
                  <p className="text-2xl font-bold text-[var(--text-primary)]">
                    {derivados.compactacion.toFixed(1)}
                    <span className="text-lg text-[var(--text-muted)] ml-1">%</span>
                  </p>
                </div>
                {derivados.deltaH !== null && (
                  <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1">
                      Δ Humedad
                    </p>
                    <p className="text-2xl font-bold text-[var(--text-primary)]">
                      {derivados.deltaH >= 0 ? "+" : ""}
                      {derivados.deltaH.toFixed(1)}
                      <span className="text-lg text-[var(--text-muted)] ml-1">%</span>
                    </p>
                  </div>
                )}
                <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl">
                  <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1">
                    Mínimo Exigido
                  </p>
                  <p className="text-2xl font-bold text-[var(--text-primary)]">
                    95<span className="text-lg text-[var(--text-muted)] ml-1">%</span>
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
