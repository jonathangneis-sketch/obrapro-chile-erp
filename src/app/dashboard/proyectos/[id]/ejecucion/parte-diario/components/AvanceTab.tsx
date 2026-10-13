"use client";

import React from "react";
import { motion } from "framer-motion";
import { Plus, Minus, CheckCircle2, Circle } from "lucide-react";
import { useParteDiarioStore } from "../store";

// ── Colores por especialidad ──────────────────────────────────────────────────
const COLOR_ESP: Record<string, { bg: string; text: string }> = {
  Estructura: { bg: "rgba(45,107,228,0.10)", text: "#2D6BE4" },
  Albanilería: { bg: "rgba(217,119,6,0.10)", text: "#D97706" },
  Sanitario: { bg: "rgba(6,182,212,0.10)", text: "#0891B2" },
  Eléctrico: { bg: "rgba(124,58,237,0.10)", text: "#7C3AED" },
};

function getColor(esp: string) {
  return COLOR_ESP[esp] ?? { bg: "rgba(100,116,139,0.10)", text: "#64748B" };
}

// ── Componente ────────────────────────────────────────────────────────────────
export function AvanceTab() {
  const { partidas, setCantidadHoy } = useParteDiarioStore();

  const totalPartidas = partidas.length;
  const conAvance = partidas.filter((p) => p.cantidadHoy > 0).length;
  const pctAvanceDia =
    totalPartidas === 0 ? 0 : Math.round((conAvance / totalPartidas) * 100);

  return (
    <div className="space-y-3">
      {/* ── Resumen del día ── */}
      <div
        className="rounded-2xl p-4 flex items-center justify-between gap-3"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div className="min-w-0">
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Avance registrado hoy
          </p>
          <p
            style={{
              fontSize: "28px",
              fontWeight: 900,
              color: "var(--primary)",
              lineHeight: 1,
              fontFamily: "var(--font-jetbrains)",
            }}
          >
            {conAvance}{" "}
            <span style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              / {totalPartidas} partidas
            </span>
          </p>
        </div>
        <svg width="52" height="52" viewBox="0 0 52 52" className="shrink-0">
          <circle
            cx="26"
            cy="26"
            r="22"
            fill="none"
            stroke="var(--border-default)"
            strokeWidth="4"
          />
          <circle
            cx="26"
            cy="26"
            r="22"
            fill="none"
            stroke={
              pctAvanceDia >= 80
                ? "#16A34A"
                : pctAvanceDia >= 40
                  ? "#D97706"
                  : "#2D6BE4"
            }
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 22}`}
            strokeDashoffset={`${2 * Math.PI * 22 * (1 - pctAvanceDia / 100)}`}
            style={{
              transform: "rotate(-90deg)",
              transformOrigin: "50% 50%",
              transition: "stroke-dashoffset 0.5s ease",
            }}
          />
          <text
            x="26"
            y="30"
            textAnchor="middle"
            style={{
              fontSize: "11px",
              fontWeight: 900,
              fill: "var(--text-primary)",
              fontFamily: "var(--font-jetbrains)",
            }}
          >
            {pctAvanceDia}%
          </text>
        </svg>
      </div>

      <p
        style={{
          fontSize: "12px",
          color: "var(--text-muted)",
          paddingLeft: "4px",
        }}
      >
        Ingresa la{" "}
        <strong style={{ color: "var(--text-primary)" }}>cantidad</strong>{" "}
        ejecutada hoy por cada partida.
      </p>

      {/* ── Cards de partidas ── */}
      <div className="space-y-2">
        {partidas.map((p) => {
          const pctAcumulado = Math.min(
            100,
            Math.round(
              ((p.cantidadAcumulada + p.cantidadHoy) / p.cantidadTotal) * 100,
            ),
          );
          const { bg, text } = getColor(p.especialidad);
          const completada = p.cantidadHoy > 0;

          return (
            <motion.div
              key={p.id}
              layout
              className="rounded-2xl overflow-hidden"
              style={{
                background: "var(--bg-surface)",
                border: completada
                  ? `1px solid rgba(22,163,74,0.35)`
                  : "1px solid var(--border-default)",
              }}
            >
              <div className="px-4 pt-4 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        background: bg,
                        color: text,
                        fontSize: "9.5px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        padding: "2px 8px",
                        borderRadius: "20px",
                        marginBottom: "4px",
                      }}
                    >
                      {p.especialidad}
                    </span>
                    <p
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        lineHeight: 1.3,
                      }}
                    >
                      {p.nombre}
                    </p>
                  </div>
                  {completada ? (
                    <CheckCircle2
                      size={20}
                      style={{ color: "#16A34A", flexShrink: 0 }}
                    />
                  ) : (
                    <Circle
                      size={20}
                      style={{ color: "var(--border-strong)", flexShrink: 0 }}
                    />
                  )}
                </div>

                <div className="mt-3">
                  <div className="flex justify-between mb-1">
                    <span
                      style={{ fontSize: "10px", color: "var(--text-muted)" }}
                    >
                      Acumulado: {p.cantidadAcumulada + p.cantidadHoy}{" "}
                      {p.unidad} / {p.cantidadTotal} {p.unidad}
                    </span>
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        color:
                          pctAcumulado >= 100
                            ? "#16A34A"
                            : "var(--text-secondary)",
                      }}
                    >
                      {pctAcumulado}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: "6px",
                      borderRadius: "3px",
                      background: "var(--bg-elevated)",
                      overflow: "hidden",
                    }}
                  >
                    <motion.div
                      style={{
                        height: "100%",
                        borderRadius: "3px",
                        background:
                          pctAcumulado >= 100
                            ? "#16A34A"
                            : pctAcumulado >= 70
                              ? "#D97706"
                              : "var(--primary)",
                      }}
                      animate={{ width: `${pctAcumulado}%` }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                    />
                  </div>
                </div>
              </div>

              <div
                className="px-4 pb-4 pt-2 flex flex-wrap items-center justify-between gap-3"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <div className="min-w-0">
                  <p
                    style={{
                      fontSize: "10px",
                      color: "var(--text-muted)",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      marginBottom: "2px",
                    }}
                  >
                    Cantidad hoy ({p.unidad})
                  </p>
                  <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                    Restante:{" "}
                    {Math.max(
                      0,
                      p.cantidadTotal - p.cantidadAcumulada - p.cantidadHoy,
                    ).toFixed(1)}{" "}
                    {p.unidad}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={() => setCantidadHoy(p.id, p.cantidadHoy - 1)}
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "12px",
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border-default)",
                      display: "flex",
                      alignItems: "center",
                      justifyItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      color: "var(--text-secondary)",
                      WebkitTapHighlightColor: "transparent",
                    }}
                  >
                    <Minus size={16} />
                  </motion.button>

                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={p.cantidadHoy === 0 ? "" : p.cantidadHoy}
                    onChange={(e) =>
                      setCantidadHoy(p.id, parseFloat(e.target.value) || 0)
                    }
                    placeholder="0"
                    style={{
                      width: "72px",
                      height: "44px",
                      textAlign: "center",
                      borderRadius: "12px",
                      border: completada
                        ? "2px solid rgba(22,163,74,0.5)"
                        : "1px solid var(--border-default)",
                      background: completada
                        ? "rgba(22,163,74,0.06)"
                        : "var(--bg-surface)",
                      fontSize: "18px",
                      fontWeight: 900,
                      color: completada ? "#16A34A" : "var(--text-primary)",
                      fontFamily: "var(--font-jetbrains)",
                      outline: "none",
                    }}
                    inputMode="decimal"
                  />

                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={() => setCantidadHoy(p.id, p.cantidadHoy + 1)}
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "12px",
                      background: "var(--primary)",
                      border: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      color: "#fff",
                      WebkitTapHighlightColor: "transparent",
                    }}
                  >
                    <Plus size={16} />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
