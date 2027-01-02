"use client";

/**
 * Pestaña "Matriz IPER" del módulo SSO — extraída de
 * proyectos/[id]/sso/page.tsx al dividir ese archivo (backlog P2, ago-2026,
 * 2150 líneas). Sin cambios de comportamiento, solo movimiento de código.
 */

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  labelProbabilidad,
  labelConsecuencia,
  labelClasificacion,
  evaluarIPER,
  detalleSeguimientoIPER,
} from "@/lib/engines/sso";
import { fechaISOChile, formatFechaCL } from "@/lib/utils/fechaChile";
import type {
  IPERItem,
  ProbabilidadIPER,
  ConsecuenciaIPER,
  ResultadoIPER,
} from "@/lib/engines/sso";
import { ClasifBadge } from "./ssoShared";

interface IperTabProps {
  matrizIPER: {
    probabilidad: ProbabilidadIPER;
    consecuencia: ConsecuenciaIPER;
    resultado: ResultadoIPER;
  }[];
  iperConNivel: (IPERItem & { resultado: ResultadoIPER })[];
  iperItems: IPERItem[];
  showFormIPER: boolean;
  setShowFormIPER: React.Dispatch<React.SetStateAction<boolean>>;
  newIPER: Omit<IPERItem, "id">;
  setNewIPER: React.Dispatch<React.SetStateAction<Omit<IPERItem, "id">>>;
  agregarIPER: () => void;
  cambiarEstadoIPER: (id: string, estado: IPERItem["estado"]) => void;
  eliminarIPER: (id: string) => void;
}

export default function IperTab({
  matrizIPER,
  iperConNivel,
  iperItems,
  showFormIPER,
  setShowFormIPER,
  newIPER,
  setNewIPER,
  agregarIPER,
  cambiarEstadoIPER,
  eliminarIPER,
}: IperTabProps) {
  return (
            <motion.div
              key="iper"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {/* Matriz visual 5×5 */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  padding: 24,
                  marginBottom: 24,
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "var(--text-secondary)",
                    marginBottom: 16,
                  }}
                >
                  MATRIZ DE RIESGO 5×5 — PROBABILIDAD × CONSECUENCIA
                </div>
                <div
                  style={{ display: "flex", gap: 16, alignItems: "flex-start", overflowX: "auto", paddingBottom: 4.0 }}
                >
                  {/* Eje Y label */}
                  <div
                    style={{
                      fontSize: "10px",
                      color: "var(--text-muted)",
                      writingMode: "vertical-lr",
                      transform: "rotate(180deg)",
                      textAlign: "center",
                      letterSpacing: "0.1em",
                      fontWeight: 600,
                      textTransform: "uppercase",
                    }}
                  >
                    Probabilidad →
                  </div>
                  <div>
                    {/* Header consecuencias */}
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        marginBottom: 3.0,
                        paddingLeft: 72,
                      }}
                    >
                      {[1, 2, 3, 4, 5].map((c) => (
                        <div
                          key={c}
                          style={{
                            width: 72,
                            textAlign: "center",
                            fontSize: "9.5px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                          }}
                        >
                          {
                            labelConsecuencia(c as ConsecuenciaIPER).split(
                              " ",
                            )[0]
                          }
                        </div>
                      ))}
                    </div>
                    {[1, 2, 3, 4, 5].map((p) => (
                      <div
                        key={p}
                        style={{
                          display: "flex",
                          gap: 8,
                          marginBottom: 3.0,
                          alignItems: "center",
                        }}
                      >
                        <div
                          style={{
                            width: 70,
                            fontSize: "9.5px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            textAlign: "right",
                            paddingRight: 8,
                          }}
                        >
                          {labelProbabilidad(p as ProbabilidadIPER)}
                        </div>
                        {[1, 2, 3, 4, 5].map((c) => {
                          const cell = matrizIPER.find(
                            (m) => m.probabilidad === p && m.consecuencia === c,
                          );
                          if (!cell) return null;
                          const nivel = cell.resultado.nivelRiesgo;
                          const color = cell.resultado.color;
                          // Count how many items land here
                          const count = iperConNivel.filter(
                            (i) => i.probabilidad === p && i.consecuencia === c,
                          ).length;
                          return (
                            <div
                              key={c}
                              style={{
                                width: 72,
                                height: 40,
                                background: color + "33",
                                border: `1px solid ${color}88`,
                                borderRadius: 4,
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                position: "relative",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "14px",
                                  fontWeight: 800,
                                  color,
                                  fontFamily: "var(--font-mono, monospace)",
                                }}
                              >
                                {nivel}
                              </span>
                              {count > 0 && (
                                <span
                                  style={{
                                    position: "absolute",
                                    top: 2,
                                    right: 2,
                                    background: color,
                                    color: "var(--text-inverse)",
                                    borderRadius: "50%",
                                    width: 16,
                                    height: 16,
                                    fontSize: "9.5px",
                                    fontWeight: 800,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  {count}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                    <div
                      style={{
                        fontSize: "9.5px",
                        color: "var(--text-muted)",
                        marginTop: 8,
                        paddingLeft: 72,
                      }}
                    >
                      ← Consecuencia →
                    </div>
                  </div>

                  {/* Leyenda */}
                  <div
                    style={{
                      marginLeft: 24,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      flexShrink: 0,
                    }}
                  >
                    {[
                      { max: 4, label: "Trivial", color: "var(--status-success)" },
                      {
                        max: 8,
                        label: "Tolerable",
                        color: "color-mix(in srgb, var(--status-success) 60%, var(--status-warning))",
                      },
                      { max: 12, label: "Moderado", color: "var(--status-warning)" },
                      { max: 16, label: "Importante", color: "var(--primary)" },
                      { max: 25, label: "Intolerable", color: "var(--status-error)" },
                    ].map((r) => (
                      <div
                        key={r.label}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: "10px",
                        }}
                      >
                        <div
                          style={{
                            width: 14,
                            height: 14,
                            background: `color-mix(in srgb, ${r.color} 35%, transparent)`,
                            border: `1px solid ${r.color}`,
                            borderRadius: 3,
                          }}
                        />
                        <span
                          style={{
                            color: "var(--text-secondary)",
                            fontWeight: 600,
                          }}
                        >
                          {r.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Lista IPER */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 700 }}>
                  Ítems IPER ({iperItems.length})
                </div>
                <button
                  onClick={() => setShowFormIPER((v) => !v)}
                  style={{
                    background: "var(--primary)",
                    color: "var(--text-inverse)",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Plus size={13} />
                  Agregar peligro
                </button>
              </div>

              {/* Formulario nuevo IPER */}
              <AnimatePresence>
                {showFormIPER && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--primary)",
                      borderRadius: 10,
                      padding: 16,
                      marginBottom: 16,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        marginBottom: 16,
                        color: "var(--primary)",
                      }}
                    >
                      NUEVO ÍTEM IPER
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
                        gap: 16,
                        marginBottom: 16,
                      }}
                    >
                      {[
                        { label: "Tarea/Actividad", key: "tarea" as const },
                        {
                          label: "Peligro identificado",
                          key: "peligro" as const,
                        },
                        {
                          label: "Riesgo (consecuencia)",
                          key: "riesgo" as const,
                        },
                        { label: "Responsable", key: "responsable" as const },
                        { label: "Plazo de la medida", key: "plazo" as const, tipo: "date" },
                        { label: "Fecha de revisión", key: "fechaRevision" as const, tipo: "date" },
                        {
                          label: "Riesgo residual (tras las medidas)",
                          key: "riesgoResidual" as const,
                        },
                      ].map((f: { label: string; key: "tarea" | "peligro" | "riesgo" | "responsable" | "plazo" | "fechaRevision" | "riesgoResidual"; tipo?: string }) => (
                        <div key={f.key}>
                          <label
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              display: "block",
                              marginBottom: 4.0,
                            }}
                          >
                            {f.label}
                          </label>
                          <input
                            type={f.tipo ?? "text"}
                            value={newIPER[f.key] ?? ""}
                            onChange={(e) =>
                              setNewIPER((prev) => ({
                                ...prev,
                                [f.key]: e.target.value,
                              }))
                            }
                            style={{
                              width: "100%",
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              borderRadius: 6,
                              padding: "8px 8px",
                              fontSize: "12px",
                              color: "var(--text-primary)",
                              boxSizing: "border-box",
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
                        gap: 16,
                        marginBottom: 16,
                      }}
                    >
                      <div>
                        <label htmlFor="iper-tab-medidas-de-control"
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4.0,
                          }}
                        >
                          Medidas de control
                        </label>
                        <textarea id="iper-tab-medidas-de-control"
                          value={newIPER.medidasControl}
                          onChange={(e) =>
                            setNewIPER((prev) => ({
                              ...prev,
                              medidasControl: e.target.value,
                            }))
                          }
                          rows={2}
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "8px 8px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                            resize: "vertical",
                          }}
                        />
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <div>
                          <label
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              display: "block",
                              marginBottom: 4.0,
                            }}
                          >
                            Probabilidad (1–5)
                          </label>
                          <div style={{ display: "flex", gap: 8 }}>
                            {[1, 2, 3, 4, 5].map((v) => (
                              <button
                                key={v}
                                onClick={() =>
                                  setNewIPER((prev) => ({
                                    ...prev,
                                    probabilidad: v as ProbabilidadIPER,
                                  }))
                                }
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 6,
                                  border:
                                    newIPER.probabilidad === v
                                      ? "2px solid var(--primary)"
                                      : "1px solid var(--border-default)",
                                  background:
                                    newIPER.probabilidad === v
                                      ? "var(--primary)"
                                      : "var(--bg-elevated)",
                                  color:
                                    newIPER.probabilidad === v
                                      ? "var(--text-inverse)"
                                      : "var(--text-primary)",
                                  fontSize: "13px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              display: "block",
                              marginBottom: 4.0,
                            }}
                          >
                            Consecuencia (1–5)
                          </label>
                          <div style={{ display: "flex", gap: 8 }}>
                            {[1, 2, 3, 4, 5].map((v) => (
                              <button
                                key={v}
                                onClick={() =>
                                  setNewIPER((prev) => ({
                                    ...prev,
                                    consecuencia: v as ConsecuenciaIPER,
                                  }))
                                }
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 6,
                                  border:
                                    newIPER.consecuencia === v
                                      ? "2px solid var(--primary)"
                                      : "1px solid var(--border-default)",
                                  background:
                                    newIPER.consecuencia === v
                                      ? "var(--primary)"
                                      : "var(--bg-elevated)",
                                  color:
                                    newIPER.consecuencia === v
                                      ? "var(--text-inverse)"
                                      : "var(--text-primary)",
                                  fontSize: "13px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                        {/* Preview nivel */}
                        {(() => {
                          const prev = evaluarIPER({
                            probabilidad: newIPER.probabilidad,
                            consecuencia: newIPER.consecuencia,
                          });
                          return (
                            <div
                              style={{
                                fontSize: "11px",
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                              }}
                            >
                              <span style={{ color: "var(--text-muted)" }}>
                                Nivel:
                              </span>
                              <strong
                                style={{
                                  color: prev.color,
                                  fontFamily: "var(--font-mono, monospace)",
                                }}
                              >
                                {prev.nivelRiesgo}
                              </strong>
                              <ClasifBadge
                                clasificacion={labelClasificacion(
                                  prev.clasificacion,
                                )}
                                color={prev.color}
                              />
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        onClick={() => setShowFormIPER(false)}
                        style={{
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          borderRadius: 7,
                          padding: "8px 16px",
                          fontSize: "12px",
                          cursor: "pointer",
                          color: "var(--text-secondary)",
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={agregarIPER}
                        style={{
                          background: "var(--primary)",
                          color: "var(--text-inverse)",
                          border: "none",
                          borderRadius: 7,
                          padding: "8px 16px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Agregar ítem
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Tabla IPER */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                <div className="overflow-x-auto">
                  <table style={{ width: "100%", minWidth: 820, borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "var(--bg-elevated)" }}>
                        {[
                          "Tarea / Peligro",
                          "Riesgo",
                          "P",
                          "C",
                          "NR",
                          "Clasificación",
                          "Control",
                          "Estado",
                          "",
                        ].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "8px 16px",
                              textAlign: "left",
                              fontSize: "10px",
                              fontWeight: 700,
                              color: "var(--text-muted)",
                              textTransform: "uppercase",
                              letterSpacing: "0.05em",
                              borderBottom: "1px solid var(--border-default)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {iperConNivel.map((item, idx) => (
                        <tr
                          key={item.id}
                          style={{
                            borderBottom:
                              idx < iperConNivel.length - 1
                                ? "1px solid var(--border-subtle)"
                                : "none",
                            opacity: item.estado === "cerrado" ? 0.55 : 1,
                          }}
                        >
                          <td style={{ padding: "8px 16px" }}>
                            <div style={{ fontSize: "12px", fontWeight: 600 }}>
                              {item.tarea}
                            </div>
                            <div
                              style={{
                                fontSize: "10px",
                                color: "var(--text-muted)",
                              }}
                            >
                              {item.peligro}
                            </div>
                          </td>
                          <td
                            style={{
                              padding: "8px 16px",
                              fontSize: "11px",
                              color: "var(--text-secondary)",
                              maxWidth: 140,
                            }}
                          >
                            {item.riesgo}
                          </td>
                          <td
                            style={{ padding: "8px 16px", textAlign: "center" }}
                          >
                            <span
                              style={{
                                fontFamily: "var(--font-mono, monospace)",
                                fontWeight: 700,
                                fontSize: "13px",
                              }}
                            >
                              {item.probabilidad}
                            </span>
                          </td>
                          <td
                            style={{ padding: "8px 16px", textAlign: "center" }}
                          >
                            <span
                              style={{
                                fontFamily: "var(--font-mono, monospace)",
                                fontWeight: 700,
                                fontSize: "13px",
                              }}
                            >
                              {item.consecuencia}
                            </span>
                          </td>
                          <td
                            style={{ padding: "8px 16px", textAlign: "center" }}
                          >
                            <span
                              style={{
                                fontFamily: "var(--font-mono, monospace)",
                                fontWeight: 800,
                                fontSize: "16px",
                                color: item.resultado.color,
                              }}
                            >
                              {item.resultado.nivelRiesgo}
                            </span>
                          </td>
                          <td style={{ padding: "8px 16px" }}>
                            <ClasifBadge
                              clasificacion={labelClasificacion(
                                item.resultado.clasificacion,
                              )}
                              color={item.resultado.color}
                            />
                          </td>
                          <td
                            style={{
                              padding: "8px 16px",
                              fontSize: "10px",
                              color: "var(--text-secondary)",
                              maxWidth: 180,
                            }}
                          >
                            {item.medidasControl}
                            {(() => {
                              const detalle = detalleSeguimientoIPER(item, fechaISOChile(), (iso) => formatFechaCL(iso));
                              return detalle ? ` · ${detalle}` : "";
                            })()}
                          </td>
                          <td style={{ padding: "8px 16px" }}>
                            <select
                              value={item.estado}
                              onChange={(e) =>
                                cambiarEstadoIPER(
                                  item.id,
                                  e.target.value as IPERItem["estado"],
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 5,
                                padding: "4.0px 8px",
                                fontSize: "11px",
                                color: "var(--text-primary)",
                                cursor: "pointer",
                              }}
                            >
                              <option value="pendiente">Pendiente</option>
                              <option value="en_proceso">En proceso</option>
                              <option value="cerrado">Cerrado</option>
                            </select>
                          </td>
                          <td style={{ padding: "8px 16px" }}>
                            <button
                              onClick={() => eliminarIPER(item.id)}
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                color: "var(--text-muted)",
                                padding: 4.0,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                minWidth: 32,
                                minHeight: 32,
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {iperItems.length === 0 && (
                        <tr>
                          <td
                            colSpan={9}
                            style={{
                              padding: "32px",
                              textAlign: "center",
                              color: "var(--text-muted)",
                              fontSize: "13px",
                            }}
                          >
                            Sin ítems IPER registrados. Agrega el primer peligro
                            identificado.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
);
}
