"use client";

/**
 * OBRAPRO CHILE — Barra de estado de herramienta
 * ============================================================================
 * Resuelve dos hallazgos de auditoría (jun 2026):
 *   B1 — Sin proyecto activo ninguna herramienta persiste: banner bloqueante
 *        con enlace a /dashboard/proyectos.
 *   F2 — Sin indicador de guardado automático: estado "Guardando…/Guardado ✓"
 *        alimentado por useEstadoHerramienta().guardando.
 *
 * Uso (una línea bajo el header de cada herramienta):
 *   <BarraEstadoHerramienta proyectoId={proyectoId} guardando={guardando} />
 */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, FolderOpen, Check, Loader2 } from "lucide-react";

interface Props {
  proyectoId: string | null;
  /** Estado de guardado del hook useEstadoHerramienta. */
  guardando?: boolean;
  className?: string;
}

export function BarraEstadoHerramienta({
  proyectoId,
  guardando = false,
  className = "",
}: Props) {
  // "Guardado hace Xs" — recordamos el último guardado terminado
  const [ultimoGuardado, setUltimoGuardado] = useState<Date | null>(null);
  const guardandoPrev = useRef(guardando);

  useEffect(() => {
    if (guardandoPrev.current && !guardando) setUltimoGuardado(new Date());
    guardandoPrev.current = guardando;
  }, [guardando]);

  // ── B1: sin proyecto activo — banner bloqueante ───────────────────────────
  if (!proyectoId) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.175 }}
        className={`flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 rounded-xl mb-4 ${className}`}
        style={{
          background: "color-mix(in srgb, var(--accent) 8%, transparent)",
          border:
            "1px solid color-mix(in srgb, var(--accent) 35%, transparent)",
        }}
        role="alert"
      >
        <div className="flex items-center gap-2.5 flex-1">
          <AlertTriangle
            size={15}
            style={{ color: "var(--accent)", flexShrink: 0 }}
          />
          <div>
            <p
              className="text-[11.5px] font-black"
              style={{ color: "var(--text-primary)" }}
            >
              Sin proyecto activo — tu trabajo NO se está guardando
            </p>
            <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
              Selecciona un proyecto para persistir con versionado y auditoría
              (Firestore + caché local).
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/proyectos"
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[10.5px] font-black uppercase tracking-wider transition-transform hover:scale-[1.03] flex-shrink-0"
          style={{ background: "var(--accent)", color: "#fff" }}
        >
          <FolderOpen size={12} /> Elegir proyecto
        </Link>
      </motion.div>
    );
  }

  // ── F2: indicador de guardado automático ──────────────────────────────────
  return (
    <div className={`flex justify-end mb-2 ${className}`} aria-live="polite">
      <AnimatePresence mode="wait">
        {guardando ? (
          <motion.span
            key="guardando"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-1.5 text-[10px] font-bold"
            style={{ color: "var(--text-muted)" }}
          >
            <Loader2 size={11} className="animate-spin" /> Guardando…
          </motion.span>
        ) : ultimoGuardado ? (
          <motion.span
            key="guardado"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-1.5 text-[10px] font-bold"
            style={{ color: "var(--text-muted)" }}
          >
            <Check size={11} style={{ color: "#16A34A" }} />
            Guardado{" "}
            {ultimoGuardado.toLocaleTimeString("es-CL", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </motion.span>
        ) : (
          <motion.span
            key="auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-[10px] font-bold"
            style={{ color: "var(--text-muted)" }}
          >
            Guardado automático activo
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
