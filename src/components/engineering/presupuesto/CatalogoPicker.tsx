"use client";

/**
 * CatalogoPicker — ObraPro Chile
 * Modal de búsqueda y selección del catálogo maestro.
 *
 * Modos:
 *   "apu"     → devuelve APUDetallado pre-poblado para /herramientas/apu
 *   "partida" → devuelve PartidaAPU con precio directo para /herramientas/presupuesto
 */

import React, { useState, useMemo } from "react";
import { Search, X, Database, ChevronRight, Package } from "lucide-react";
import { motion } from "framer-motion";
import {
  buscarAPUSeed,
  seedToAPUDetallado,
  seedToPartidaAPU,
  APUS_NUÑOA_2024,
} from "@/lib/services/catalogoBridge";
import type { APUSeed } from "@/lib/data/catalogo-maestro-seed";
import type { APUDetallado, PartidaAPU } from "@/lib/engines/apuEngine";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return "$ " + n.toLocaleString("es-CL", { maximumFractionDigits: 0 });
}

const CAPITULO_COLORES: Record<string, string> = {
  "Obra Gruesa": "#1E3A5F",
  Fundaciones: "#1E3A5F",
  Estructura: "#1E3A5F",
  Terminaciones: "#16A34A",
  Instalaciones: "#2D6BE4",
  "Obras Civiles": "#D97706",
};

function colorCapitulo(capitulo: string): string {
  const key = Object.keys(CAPITULO_COLORES).find((k) =>
    capitulo.toLowerCase().includes(k.toLowerCase())
  );
  return key ? CAPITULO_COLORES[key] : "#6B7280";
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface CatalogPickerProps {
  mode: "apu" | "partida";
  capituloActivo?: string;
  onSelectAPU?: (apu: APUDetallado) => void;
  onSelectPartida?: (partida: PartidaAPU) => void;
  onClose: () => void;
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function CatalogoPicker({
  mode,
  capituloActivo = "1",
  onSelectAPU,
  onSelectPartida,
  onClose,
}: CatalogPickerProps) {
  const [query, setQuery] = useState("");
  const [capFiltro, setCapFiltro] = useState<string>("Todos");

  // Capítulos distintos presentes en el catálogo (para chips de filtro)
  const capitulos = useMemo<string[]>(() => {
    const set = new Set(APUS_NUÑOA_2024.map((a) => a.capitulo).filter(Boolean));
    return ["Todos", ...Array.from(set)];
  }, []);

  const resultados = useMemo<APUSeed[]>(() => {
    const base = buscarAPUSeed(query);
    return capFiltro === "Todos" ? base : base.filter((a) => a.capitulo === capFiltro);
  }, [query, capFiltro]);

  function handleSelect(seed: APUSeed) {
    if (mode === "apu" && onSelectAPU) {
      onSelectAPU(seedToAPUDetallado(seed));
    } else if (mode === "partida" && onSelectPartida) {
      onSelectPartida(seedToPartidaAPU(seed, capituloActivo));
    }
    onClose();
  }

  const total = APUS_NUÑOA_2024.length;

  return (
    // AnimatePresence debe estar en el padre para animaciones de salida.
    // La animación de entrada (initial/animate) funciona correctamente aquí.
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(30,58,95,0.55)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          style={{
            background: "var(--bg-surface)",
            borderRadius: 16,
            border: "1px solid rgba(226,232,240,0.8)",
            boxShadow: "0 24px 64px rgba(30,58,95,0.18)",
            width: "100%",
            maxWidth: 600,
            maxHeight: "82vh",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "18px 24px",
              borderBottom: "1px solid rgba(226,232,240,0.8)",
              display: "flex",
              alignItems: "center",
              gap: 12,
              background: "rgba(45,107,228,0.04)",
            }}
          >
            <div
              style={{
                padding: 8,
                background: "rgba(45,107,228,0.12)",
                borderRadius: 10,
                flexShrink: 0,
              }}
            >
              <Database size={16} color="#2D6BE4" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: "var(--text-primary)",
                  margin: 0,
                  letterSpacing: "-0.01em",
                }}
              >
                {mode === "apu" ? "Importar APU del Catálogo Maestro" : "Agregar Partida del Catálogo"}
              </p>
              <p style={{ fontSize: 10, color: "#9CA3AF", margin: 0, marginTop: 1 }}>
                Edificio Ñuñoa 2024 · {total} APUs con recursos desagregados
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                padding: 6,
                color: "#9CA3AF",
                background: "none",
                border: "none",
                cursor: "pointer",
                borderRadius: 8,
                flexShrink: 0,
              }}
              title="Cerrar"
            >
              <X size={16} />
            </button>
          </div>

          {/* Buscador */}
          <div
            style={{
              padding: "12px 24px",
              borderBottom: "1px solid rgba(226,232,240,0.5)",
            }}
          >
            <div style={{ position: "relative" }}>
              <Search
                size={13}
                style={{
                  position: "absolute",
                  left: 11,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#9CA3AF",
                  pointerEvents: "none",
                }}
              />
              <input
                autoFocus
                placeholder="Buscar por descripción, código o capítulo…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 10px 9px 32px",
                  fontSize: 13,
                  border: "1px solid rgba(226,232,240,0.9)",
                  borderRadius: 8,
                  outline: "none",
                  color: "var(--text-primary)",
                  background: "#FAFAFA",
                  boxSizing: "border-box",
                  fontFamily: "DM Sans, sans-serif",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "#2D6BE4";
                  e.currentTarget.style.background = "var(--bg-surface)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "rgba(226,232,240,0.9)";
                  e.currentTarget.style.background = "#FAFAFA";
                }}
              />
            </div>
            {!query && (
              <p style={{ fontSize: 10, color: "#9CA3AF", margin: "6px 0 0 2px" }}>
                Mostrando los primeros 20 resultados — escribe para filtrar
              </p>
            )}

            {/* Chips de filtro por capítulo */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 9 }}>
              {capitulos.map((cap) => {
                const active = capFiltro === cap;
                return (
                  <button
                    key={cap}
                    onClick={() => setCapFiltro(cap)}
                    style={{
                      fontSize: 9,
                      fontWeight: 800,
                      letterSpacing: "0.02em",
                      padding: "3px 9px",
                      borderRadius: 20,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      transition: "all 0.12s",
                      color: active ? "#fff" : "#64748B",
                      background: active ? "#2D6BE4" : "#F1F5F9",
                      border: `1px solid ${active ? "#2D6BE4" : "#E2E8F0"}`,
                    }}
                  >
                    {cap}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resultados */}
          <div style={{ flex: 1, overflowY: "auto" }}>
            {resultados.length === 0 ? (
              <div
                style={{
                  padding: 32,
                  textAlign: "center",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Package size={24} color="#D1D5DB" />
                <p style={{ fontSize: 13, color: "#9CA3AF", margin: 0 }}>
                  Sin resultados para &ldquo;{query}&rdquo;
                </p>
                <p style={{ fontSize: 11, color: "#D1D5DB", margin: 0 }}>
                  Prueba con términos como: hormigón, moldaje, enfierradura, tabique
                </p>
              </div>
            ) : (
              <ul style={{ margin: 0, padding: "4px 0", listStyle: "none" }}>
                {resultados.map((seed) => {
                  const color = colorCapitulo(seed.capitulo);
                  const nRecursos = seed.recursos.length;
                  return (
                    <li key={seed.codigo}>
                      <button
                        onClick={() => handleSelect(seed)}
                        style={{
                          width: "100%",
                          padding: "10px 24px",
                          textAlign: "left",
                          background: "none",
                          border: "none",
                          borderBottom: "1px solid rgba(226,232,240,0.4)",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          transition: "background 0.1s",
                        }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.background =
                            "rgba(45,107,228,0.05)";
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.background = "none";
                        }}
                      >
                        {/* Código + capítulo */}
                        <div style={{ flexShrink: 0, width: 52 }}>
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 800,
                              color: "#fff",
                              background: color,
                              padding: "3px 6px",
                              borderRadius: 4,
                              fontFamily: "JetBrains Mono, monospace",
                              display: "block",
                              textAlign: "center",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {seed.codigo}
                          </span>
                        </div>

                        {/* Descripción */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: "var(--text-primary)",
                              margin: 0,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {seed.descripcion}
                          </p>
                          <div
                            style={{
                              display: "flex",
                              gap: 8,
                              marginTop: 2,
                              alignItems: "center",
                            }}
                          >
                            <span style={{ fontSize: 10, color: "#9CA3AF" }}>
                              {seed.capitulo}
                            </span>
                            {seed.subcapitulo && (
                              <>
                                <span style={{ fontSize: 9, color: "#D1D5DB" }}>·</span>
                                <span style={{ fontSize: 10, color: "#9CA3AF" }}>
                                  {seed.subcapitulo}
                                </span>
                              </>
                            )}
                            <span
                              style={{
                                fontSize: 9,
                                color: "#9CA3AF",
                                background: "rgba(226,232,240,0.6)",
                                padding: "1px 5px",
                                borderRadius: 3,
                              }}
                            >
                              {nRecursos} recurso{nRecursos !== 1 ? "s" : ""}
                            </span>
                          </div>
                        </div>

                        {/* Precio + unidad */}
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <p
                            style={{
                              fontSize: 13,
                              fontWeight: 800,
                              color: "#16A34A",
                              margin: 0,
                              fontFamily: "JetBrains Mono, monospace",
                            }}
                          >
                            {fmt(seed.precio_unitario_clp)}
                          </p>
                          <p style={{ fontSize: 10, color: "#9CA3AF", margin: 0 }}>
                            / {seed.unidad}
                          </p>
                        </div>

                        <ChevronRight size={14} color="#D1D5DB" style={{ flexShrink: 0 }} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              padding: "10px 24px",
              borderTop: "1px solid rgba(226,232,240,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#FAFAFA",
            }}
          >
            <p style={{ fontSize: 10, color: "#9CA3AF", margin: 0 }}>
              Fuente: Edificio Ñuñoa 2024 · Precios referenciales CLP — actualizar semestralmente
            </p>
            <button
              onClick={onClose}
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#6B7280",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              Cancelar
            </button>
          </div>
        </motion.div>
      </motion.div>
  );
}
