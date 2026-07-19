"use client";

/**
 * OBRAPRO CHILE — Panel de Configuración Económica del Proyecto
 * ============================================================================
 * FUENTE ÚNICA de la regla económica del proyecto (NCh 1156):
 *   Leyes sociales · Gastos Generales · Imprevistos · Utilidad · IVA.
 *
 * - Lee la config vigente (override proyecto → global → semilla).
 * - Toda edición crea una NUEVA versión con razón obligatoria (auditoría),
 *   vía configuracionEconomicaService.guardar (batch + historial + audit log).
 * - Presupuesto e Itemizado siembran sus % de cierre desde aquí.
 */

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Landmark,
  ChevronDown,
  ChevronUp,
  Save,
  Loader2,
  Check,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import {
  CONFIGURACION_ECONOMICA_DEFAULT,
  RANGO_LEYES_SOCIALES,
  type BaseCalculo,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";

const MONO = "var(--font-mono, 'JetBrains Mono', monospace)";

const BASES: { value: BaseCalculo; label: string }[] = [
  { value: "CD", label: "sobre CD" },
  { value: "CD_GG", label: "sobre CD+GG" },
  { value: "CD_GG_IMPREVISTOS", label: "sobre CD+GG+Impr." },
];

interface Props {
  proyectoId: string | null;
  className?: string;
}

export function PanelConfiguracionEconomica({
  proyectoId,
  className = "",
}: Props) {
  const { user } = useAuth();
  const [expandido, setExpandido] = useState(false);
  const [cfg, setCfg] = useState<ConfiguracionEconomica | null>(null);
  const [razon, setRazon] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    texto: string;
  } | null>(null);

  useEffect(() => {
    if (!proyectoId) return;
    let cancelado = false;
    configuracionEconomicaService.getVigente(proyectoId).then((c) => {
      if (!cancelado) setCfg(c);
    });
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  const guardar = useCallback(async () => {
    if (!cfg || !proyectoId) return;
    if (!razon.trim()) {
      setFeedback({
        ok: false,
        texto: "Indica la razón del cambio — requerida para la auditoría.",
      });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }
    setGuardando(true);
    try {
      const guardada = await configuracionEconomicaService.guardar(
        {
          ...cfg,
          ambito: "proyecto",
          proyectoId,
          actualizadoPor: user?.uid ?? "anonimo",
          razon: razon.trim(),
        },
        user?.uid ?? "anonimo",
        razon.trim(),
      );
      setCfg(guardada);
      setRazon("");
      setFeedback({
        ok: true,
        texto: `Versión ${guardada.version} vigente. Presupuesto e Itemizado nuevos usarán estos valores.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al guardar la configuración.";
      setFeedback({ ok: false, texto: msg });
    } finally {
      setGuardando(false);
      setTimeout(() => setFeedback(null), 6000);
    }
  }, [cfg, proyectoId, razon, user]);

  if (!proyectoId) return null;
  const c = cfg ?? CONFIGURACION_ECONOMICA_DEFAULT;
  const lsFueraDeRango =
    c.leyesSocialesPct < RANGO_LEYES_SOCIALES.minProfesional;

  const inputStyle: React.CSSProperties = {
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
    borderRadius: "6px",
    padding: "4px 8px",
    fontSize: "11.5px",
    fontFamily: MONO,
    width: "72px",
    outline: "none",
    textAlign: "right",
  };
  const selectStyle: React.CSSProperties = {
    ...inputStyle,
    width: "150px",
    textAlign: "left",
    fontFamily: "inherit",
  };
  const labelStyle: React.CSSProperties = {
    color: "var(--text-muted)",
    fontSize: "9.5px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className={`rounded-2xl overflow-hidden ${className}`}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
      }}
    >
      {/* Cabecera */}
      <button
        onClick={() => setExpandido((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left"
      >
        <Landmark
          size={17}
          style={{ color: "var(--primary)", flexShrink: 0 }}
        />
        <div className="flex-1 min-w-0">
          <p
            className="text-[12px] font-black"
            style={{ color: "var(--text-primary)" }}
          >
            Configuración Económica del Proyecto
          </p>
          <p
            className="text-[10px]"
            style={{ color: "var(--text-muted)", fontFamily: MONO }}
          >
            v{c.version} ·{" "}
            {c.ambito === "proyecto"
              ? "override de proyecto"
              : "default organizacional"}{" "}
            · LS {(c.leyesSocialesPct * 100).toFixed(0)}% · GG{" "}
            {c.gastosGenerales.pct}% · Impr {c.imprevistos.pct}% · Util{" "}
            {c.utilidad.pct}% · IVA {c.ivaPct}%
          </p>
        </div>
        {expandido ? (
          <ChevronUp size={14} style={{ color: "var(--text-muted)" }} />
        ) : (
          <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />
        )}
      </button>

      <AnimatePresence>
        {expandido && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.175 }}
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div className="px-5 py-4 space-y-4">
              {/* Leyes sociales */}
              <div className="flex items-center gap-3 flex-wrap">
                <span style={{ ...labelStyle, width: "130px" }}>
                  Leyes Sociales
                </span>
                <input
                  type="number"
                  min={20}
                  max={85}
                  step={1}
                  style={inputStyle}
                  value={Math.round(c.leyesSocialesPct * 100)}
                  onChange={(e) =>
                    setCfg({
                      ...c,
                      leyesSocialesPct: Number(e.target.value) / 100,
                    })
                  }
                />
                <span
                  className="text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  % sobre jornal (CT · DL 3.500 · Ley 16.744)
                </span>
                {lsFueraDeRango && (
                  <span
                    className="flex items-center gap-1 text-[9.5px] font-bold"
                    style={{ color: "#D97706" }}
                  >
                    <AlertTriangle size={10} /> bajo mínimo profesional 60%
                    (CChC)
                  </span>
                )}
              </div>

              {/* GG / Imprevistos / Utilidad */}
              {(
                [
                  ["Gastos Generales", "gastosGenerales"],
                  ["Imprevistos", "imprevistos"],
                  ["Utilidad", "utilidad"],
                ] as const
              ).map(([etiqueta, campo]) => (
                <div key={campo} className="flex items-center gap-3 flex-wrap">
                  <span style={{ ...labelStyle, width: "130px" }}>
                    {etiqueta}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    style={inputStyle}
                    value={c[campo].pct}
                    onChange={(e) =>
                      setCfg({
                        ...c,
                        [campo]: { ...c[campo], pct: Number(e.target.value) },
                      })
                    }
                  />
                  <select
                    style={selectStyle}
                    value={c[campo].base}
                    disabled={campo === "gastosGenerales"}
                    onChange={(e) =>
                      setCfg({
                        ...c,
                        [campo]: {
                          ...c[campo],
                          base: e.target.value as BaseCalculo,
                        },
                      })
                    }
                  >
                    {BASES.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              {/* IVA */}
              <div className="flex items-center gap-3">
                <span style={{ ...labelStyle, width: "130px" }}>
                  IVA (DL 825)
                </span>
                <select
                  style={selectStyle}
                  value={c.ivaPct}
                  onChange={(e) =>
                    setCfg({ ...c, ivaPct: Number(e.target.value) })
                  }
                >
                  <option value={19}>19% — afecto</option>
                  <option value={0}>0% — exento</option>
                </select>
              </div>

              {/* Razón + guardar */}
              <div
                className="flex items-center gap-3 pt-2"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <input
                  placeholder="Razón del cambio (obligatoria — queda en auditoría)"
                  value={razon}
                  onChange={(e) => setRazon(e.target.value)}
                  className="flex-1"
                  style={{
                    ...inputStyle,
                    width: "auto",
                    textAlign: "left",
                    fontFamily: "inherit",
                  }}
                />
                <button
                  onClick={guardar}
                  disabled={guardando}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-transform hover:scale-[1.03]"
                  style={{
                    background: "var(--primary)",
                    color: "#fff",
                    opacity: guardando ? 0.7 : 1,
                  }}
                >
                  {guardando ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Save size={12} />
                  )}
                  Versionar
                </button>
              </div>

              <AnimatePresence>
                {feedback && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-1.5 text-[10.5px] font-bold"
                    style={{ color: feedback.ok ? "#16A34A" : "#DC2626" }}
                  >
                    {feedback.ok ? (
                      <Check size={11} />
                    ) : (
                      <AlertTriangle size={11} />
                    )}
                    {feedback.texto}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
