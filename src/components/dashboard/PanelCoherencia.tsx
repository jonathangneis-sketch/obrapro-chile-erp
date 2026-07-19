"use client";

/**
 * OBRAPRO CHILE — Panel de Coherencia Constructiva
 * ============================================================================
 * Widget que ejecuta el motor de coherencia (coherenciaService) sobre el
 * proyecto y muestra el semáforo + hallazgos accionables con su base
 * normativa y enlace a la herramienta afectada.
 *
 * Reglas evaluadas: CUB (cubicaciones/NCh353), APU (leyes sociales CChC/CT),
 * PRE (presupuesto NCh1156), XRE (desincronización de cadena).
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  AlertOctagon,
  Info,
  ArrowUpRight,
} from "lucide-react";
import { coherenciaService } from "@/lib/services/coherenciaService";
import type {
  HallazgoCoherencia,
  ReporteCoherencia,
} from "@/lib/engines/coherenciaEngine";

// NOTA (auditoría de rutas 03-07-2026): estas 4 rutas apuntaban a /dashboard/herramientas/*,
// eliminadas en el commit de reorganización 347ca48 y nunca actualizadas — el botón
// "abrir herramienta" de este panel llevaba a un 404 siempre. Las herramientas viven
// ahora bajo /dashboard/proyectos/{id}/... (ver Sidebar.tsx PROJECT_GROUPS).
function rutaHerramienta(
  herramienta: HallazgoCoherencia["herramienta"],
  proyectoId: string,
): string {
  const base = `/dashboard/proyectos/${proyectoId}`;
  const rutas: Record<HallazgoCoherencia["herramienta"], string> = {
    cubicaciones: `${base}/ingenieria/cubicacion`,
    apu: `${base}/presupuesto/apu`,
    presupuesto: `${base}/presupuesto/general`,
    cadena: `${base}/presupuesto/itemizado`,
  };
  return rutas[herramienta];
}

const SEV: Record<
  HallazgoCoherencia["severidad"],
  {
    icono: typeof AlertTriangle;
    color: string;
    etiqueta: string;
  }
> = {
  error: { icono: AlertOctagon, color: "#DC2626", etiqueta: "Error" },
  advertencia: {
    icono: AlertTriangle,
    color: "#D97706",
    etiqueta: "Advertencia",
  },
  info: { icono: Info, color: "var(--primary)", etiqueta: "Info" },
};

interface Props {
  proyectoId: string | null;
  className?: string;
}

export function PanelCoherencia({ proyectoId, className = "" }: Props) {
  const [reporte, setReporte] = useState<ReporteCoherencia | null>(null);
  const [evaluando, setEvaluando] = useState(false);
  const [expandido, setExpandido] = useState(false);

  const evaluar = useCallback(async () => {
    if (!proyectoId) return;
    setEvaluando(true);
    try {
      setReporte(await coherenciaService.evaluarProyecto(proyectoId));
    } catch (err) {
      console.error("[PanelCoherencia]", err);
    } finally {
      setEvaluando(false);
    }
  }, [proyectoId]);

  useEffect(() => {
    setTimeout(() => void evaluar(), 0);
  }, [evaluar]);

  if (!proyectoId) return null;

  const ok = reporte?.coherente ?? true;
  const colorEstado = !reporte
    ? "var(--text-muted)"
    : ok
      ? "#16A34A"
      : "#DC2626";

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
      {/* ── Cabecera semáforo ── */}
      <button
        onClick={() => setExpandido((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left transition-colors"
        style={{ background: "transparent" }}
      >
        {ok ? (
          <ShieldCheck
            size={18}
            style={{ color: colorEstado, flexShrink: 0 }}
          />
        ) : (
          <ShieldAlert
            size={18}
            style={{ color: colorEstado, flexShrink: 0 }}
          />
        )}

        <div className="flex-1 min-w-0">
          <p
            className="text-[12px] font-black tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Coherencia Constructiva
          </p>
          <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            {!reporte
              ? "Evaluando cadena cubicación → APU → presupuesto…"
              : ok
                ? `Sin errores · ${reporte.advertencias} advertencia${reporte.advertencias !== 1 ? "s" : ""} · NCh353 / NCh1156 / CChC`
                : `${reporte.errores} error${reporte.errores !== 1 ? "es" : ""} · ${reporte.advertencias} advertencia${reporte.advertencias !== 1 ? "s" : ""}`}
          </p>
        </div>

        <span
          onClick={(e) => {
            e.stopPropagation();
            void evaluar();
          }}
          title="Re-evaluar coherencia"
          className="p-1.5 rounded-lg transition-transform hover:scale-110 cursor-pointer"
          style={{ color: "var(--text-muted)" }}
        >
          <RefreshCw size={13} className={evaluando ? "animate-spin" : ""} />
        </span>

        {(reporte?.hallazgos.length ?? 0) > 0 &&
          (expandido ? (
            <ChevronUp size={14} style={{ color: "var(--text-muted)" }} />
          ) : (
            <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />
          ))}
      </button>

      {/* ── Hallazgos ── */}
      <AnimatePresence>
        {expandido && reporte && reporte.hallazgos.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.175 }}
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div className="max-h-72 overflow-y-auto">
              {reporte.hallazgos.map((h, i) => {
                const sev = SEV[h.severidad];
                const Icono = sev.icono;
                return (
                  <div
                    key={`${h.regla}-${h.refId ?? i}`}
                    className="flex items-start gap-2.5 px-5 py-2.5"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <Icono
                      size={13}
                      style={{
                        color: sev.color,
                        flexShrink: 0,
                        marginTop: "1px",
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-[9.5px] font-black px-1.5 py-0.5 rounded"
                          style={{
                            background: `color-mix(in srgb, ${sev.color} 12%, transparent)`,
                            color: sev.color,
                            fontFamily: "var(--font-mono, monospace)",
                          }}
                        >
                          {h.regla}
                        </span>
                        {h.normativa && (
                          <span
                            className="text-[9.5px] font-bold"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {h.normativa}
                          </span>
                        )}
                      </div>
                      <p
                        className="text-[10.5px] mt-0.5"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {h.mensaje}
                      </p>
                    </div>
                    <Link
                      href={rutaHerramienta(h.herramienta, proyectoId)}
                      title={`Abrir ${h.herramienta}`}
                      className="p-1 rounded transition-transform hover:scale-110 flex-shrink-0"
                      style={{ color: "var(--primary)" }}
                    >
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
