"use client";

import React, { useState } from "react";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Search, ChevronDown } from "lucide-react";
import { useParteDiarioStore, EstadoAsistencia } from "../store";
import { AsistenciaSinPlan, LABEL_FULL } from "./AsistenciaSinPlan";

// ── Config estados ─────────────────────────────────────────────────────────────
const ESTADOS: {
  id: EstadoAsistencia;
  label: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    id: "sin_registro",
    label: "—",
    color: "var(--text-muted)",
    bg: "var(--bg-elevated)",
    border: "var(--border-default)",
  },
  {
    id: "presente",
    label: "P",
    color: "var(--status-success)",
    bg: "color-mix(in srgb, var(--status-success) 12%, transparent)",
    border: "color-mix(in srgb, var(--status-success) 35%, transparent)",
  },
  {
    id: "ausente",
    label: "A",
    color: "var(--status-error)",
    bg: "color-mix(in srgb, var(--status-error) 10%, transparent)",
    border: "color-mix(in srgb, var(--status-error) 35%, transparent)",
  },
  {
    id: "licencia",
    label: "L",
    color: "var(--status-warning)",
    bg: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
    border: "color-mix(in srgb, var(--status-warning) 35%, transparent)",
  },
];

// ── Componente ────────────────────────────────────────────────────────────────
export function AsistenciaTab() {
  const {
    trabajadores,
    dotacionIncluida,
    motivoSinDotacion,
    setEstadoTrabajador,
    marcarTodosPresente,
  } = useParteDiarioStore();
  const [busqueda, setBusqueda] = useState("");
  const [expandido, setExpandido] = useState<string | null>(null);

  if (!dotacionIncluida) return <AsistenciaSinPlan guardada={trabajadores} motivo={motivoSinDotacion} />;

  const totales = {
    sin_registro: trabajadores.filter((t) => t.estado === "sin_registro")
      .length,
    presente: trabajadores.filter((t) => t.estado === "presente").length,
    ausente: trabajadores.filter((t) => t.estado === "ausente").length,
    licencia: trabajadores.filter((t) => t.estado === "licencia").length,
  };

  const filtrados = busqueda
    ? trabajadores.filter(
        (t) =>
          contieneTexto(t.nombre, busqueda.toLowerCase()) ||
          contieneTexto(t.cargo, busqueda.toLowerCase()),
      )
    : trabajadores;

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 text-caption text-[var(--text-secondary)]">
        Este es un registro operativo y no reemplaza el registro de asistencia
        exigido por la legislación laboral.
      </p>
      {/* ── Resumen ── */}
      <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
        {ESTADOS.map((e) => (
          <div
            key={e.id}
            className="rounded-2xl p-4 flex flex-col items-center min-w-0 text-center break-words"
            style={{ background: e.bg, border: `1px solid ${e.border}` }}
          >
            <span
              style={{
                fontSize: "var(--tipo-titulo)",
                fontWeight: 900,
                color: e.color,
                fontFamily: "var(--font-jetbrains)",
                lineHeight: 1,
              }}
            >
              {totales[e.id]}
            </span>
            <span
              style={{
                fontSize: "var(--tipo-caption)",
                color: e.color,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginTop: "2.0px",
              }}
            >
              {LABEL_FULL[e.id]}
            </span>
          </div>
        ))}
      </div>

      {/* ── Acciones rápidas ── */}
      <div className="flex gap-2">
        <div
          className="flex-1 min-w-0 flex items-center gap-2 rounded-xl px-4"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            minHeight: "44px",
          }}
        >
          <Search
            size={14}
            style={{ color: "var(--text-muted)", flexShrink: 0 }}
          />
          <input aria-label="Buscar trabajador..."
            type="search"
            placeholder="Buscar trabajador..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{
              flex: 1,
              minWidth: 0,
              background: "transparent",
              border: "none",
              outline: "none",
              fontSize: "var(--tipo-cuerpo)",
              color: "var(--text-primary)",
            }}
          />
        </div>
        <button
          onClick={marcarTodosPresente}
          style={{
            minHeight: "44px",
            padding: "0 16px",
            borderRadius: "12px",
            background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
            border: "1px solid color-mix(in srgb, var(--status-success) 30%, transparent)",
            color: "var(--status-success)",
            fontSize: "var(--tipo-caption)",
            fontWeight: 700,
            cursor: "pointer",
            whiteSpace: "nowrap",
            WebkitTapHighlightColor: "transparent",
          }}
        >
          ✓ Todos presentes
        </button>
      </div>

      {/* ── Lista de trabajadores ── */}
      <div className="space-y-2">
        {filtrados.map((t) => {
          const estadoConf = ESTADOS.find((e) => e.id === t.estado)!;
          const abierto = expandido === t.id;

          return (
            <motion.div
              key={t.id}
              layout
              className="rounded-2xl overflow-hidden"
              style={{
                background: "var(--bg-surface)",
                border: `1px solid var(--border-default)`,
              }}
            >
              <div
                className="flex flex-wrap items-center gap-4 px-4 py-2"
                style={{ minHeight: "60px" }}
              >
                <div
                  className="flex items-center justify-center rounded-full flex-shrink-0"
                  style={{
                    width: "40px",
                    height: "40px",
                    background: estadoConf.bg,
                    border: `2px solid ${estadoConf.border}`,
                    fontSize: "var(--tipo-cuerpo)",
                    fontWeight: 900,
                    color: estadoConf.color,
                  }}
                >
                  {t.nombre
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </div>

                <div className="flex-1 min-w-[120px]">
                  <p
                    style={{
                      fontSize: "var(--tipo-cuerpo)",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {t.nombre}
                  </p>
                  <p style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)" }}>
                    {t.cargo}
                  </p>
                </div>

                <div className="flex gap-2 items-center ml-auto">
                  {ESTADOS.map((e) => (
                    <motion.button
                      key={e.id}
                      whileTap={{ scale: 0.88 }}
                      onClick={() => setEstadoTrabajador(t.id, e.id)}
                      aria-label={LABEL_FULL[e.id]}
                      style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "10px",
                        border:
                          t.estado === e.id
                            ? `2px solid ${e.border}`
                            : "2px solid transparent",
                        background:
                          t.estado === e.id ? e.bg : "var(--bg-elevated)",
                        color:
                          t.estado === e.id ? e.color : "var(--text-muted)",
                        fontSize: "var(--tipo-caption)",
                        fontWeight: 900,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.15s ease",
                        WebkitTapHighlightColor: "transparent",
                      }}
                    >
                      {e.label}
                    </motion.button>
                  ))}
                </div>

                <button
                  onClick={() => setExpandido(abierto ? null : t.id)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: "8px",
                    color: "var(--text-muted)",
                  }}
                >
                  <ChevronDown
                    size={16}
                    style={{
                      transform: abierto ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s",
                    }}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {abierto && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    style={{ overflow: "hidden" }}
                  >
                    <div
                      className="px-4 pb-4 pt-0"
                      style={{ borderTop: "1px solid var(--border-subtle)" }}
                    >
                      <div className="flex items-center justify-between pt-4">
                        <div>
                          <p
                            style={{
                              fontSize: "var(--tipo-caption)",
                              color: "var(--text-muted)",
                            }}
                          >
                            RUT
                          </p>
                          <p
                            style={{
                              fontSize: "var(--tipo-caption)",
                              fontWeight: 700,
                              color: "var(--text-primary)",
                              fontFamily: "var(--font-jetbrains)",
                            }}
                          >
                            {t.rut}
                          </p>
                        </div>
                        <div>
                          <p
                            style={{
                              fontSize: "var(--tipo-caption)",
                              color: "var(--text-muted)",
                            }}
                          >
                            Estado
                          </p>
                          <p
                            style={{
                              fontSize: "var(--tipo-caption)",
                              fontWeight: 700,
                              color: estadoConf.color,
                            }}
                          >
                            {LABEL_FULL[t.estado]}
                          </p>
                        </div>
                        <button
                          style={{
                            minHeight: "36px",
                            padding: "0 16px",
                            borderRadius: "10px",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            fontSize: "var(--tipo-caption)",
                            fontWeight: 700,
                            color: "var(--text-secondary)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <FileText size={12} /> Nota
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      <p
        style={{
          fontSize: "var(--tipo-caption)",
          color: "var(--text-muted)",
          textAlign: "center",
          paddingBottom: "8px",
        }}
      >
        — = Sin registro · P = Presente · A = Ausente · L = Licencia médica
      </p>
    </div>
  );
}
