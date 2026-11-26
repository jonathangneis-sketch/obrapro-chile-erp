"use client";

/**
 * HerramientasTable — tabla editable de herramientas/equipos de una
 * partida APU (tab "herr" de PartidaCard). Extraída de PartidaCard.tsx
 * al dividir ese archivo (backlog H4 auditoría ago-2026, 1286 líneas).
 * Sin cambios de comportamiento, solo movimiento de código.
 */

import type React from "react";
import { Trash2 } from "lucide-react";
import type { HerramientaAPU } from "@/lib/engines/apuEngine";
import { MONO, pesos } from "./apuShared";
import { si } from "./partidaCardShared";

export default function HerramientasTable({
  herramientas,
  unidad,
  herrCost,
  flashIds,
  onUpdate,
  onRemove,
}: {
  herramientas: HerramientaAPU[];
  unidad: string;
  herrCost: number;
  flashIds: Set<string>;
  onUpdate: (id: string, patch: Partial<HerramientaAPU>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div
      className="rounded-xl overflow-hidden border"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: "var(--text-primary)" }}>
              {[
                { h: "Descripción", w: "auto", a: "left" },
                {
                  h: "Precio Herramienta ($)",
                  w: "130px",
                  a: "right",
                },
                { h: "Factor Desgaste", w: "110px", a: "right" },
                { h: "Costo Unit. ($/UO)", w: "110px", a: "right" },
                { h: "", w: "30px", a: "center" },
              ].map(({ h, w, a }) => (
                <th
                  key={h || "x"}
                  style={{
                    width: w === "auto" ? undefined : w,
                    minWidth: w === "auto" ? "180px" : w,
                    padding: "5px 8px",
                    textAlign: a as React.CSSProperties["textAlign"],
                    fontSize: "9.5px",
                    fontWeight: 900,
                    letterSpacing: "0.10em",
                    textTransform: "uppercase",
                    color: "var(--text-muted)", // legible sobre thead oscuro
                    borderRight: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {herramientas.map((h, ri) => {
              const isError = h.factorDesgaste <= 0;
              const isFlash = flashIds.has(h.id);
              return (
                <tr
                  key={h.id}
                  style={{
                    background: isError
                      ? "var(--bg-elevated)"
                      : ri % 2 === 0
                        ? "var(--bg-elevated)"
                        : "var(--bg-surface)",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                  onMouseEnter={(e) =>
                    !isError && (e.currentTarget.style.background = "var(--bg-elevated)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = isError
                      ? "var(--bg-elevated)"
                      : ri % 2 === 0
                        ? "var(--bg-elevated)"
                        : "var(--bg-surface)")
                  }
                >
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      aria-label="Descripción de la herramienta"
                      value={h.descripcion}
                      onChange={(e) =>
                        onUpdate(h.id, {
                          descripcion: e.target.value,
                        })
                      }
                      style={{ ...si, textAlign: "left" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "var(--text-secondary)")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      type="number"
                      aria-label="Precio herramienta ($)"
                      value={h.precioHerramienta}
                      onChange={(e) =>
                        onUpdate(h.id, {
                          precioHerramienta: Number(e.target.value),
                        })
                      }
                      style={{ ...si, width: "110px" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "var(--text-secondary)")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      type="number"
                      step="0.001"
                      aria-label="Factor de desgaste"
                      value={h.factorDesgaste}
                      onChange={(e) =>
                        onUpdate(h.id, {
                          factorDesgaste: Number(e.target.value),
                        })
                      }
                      style={{
                        ...si,
                        width: "90px",
                        color: isError ? "var(--status-error)" : "var(--text-primary)",
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = isError
                          ? "var(--status-error)"
                          : "var(--text-secondary)")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td
                    style={{
                      padding: "3px 8px",
                      textAlign: "right",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: MONO,
                        fontSize: "12.5px",
                        fontWeight: 700,
                        color: isFlash ? "var(--status-success)" : "var(--text-secondary)",
                        transition: "color 350ms ease",
                      }}
                    >
                      {pesos(h.costoUnitario ?? 0)}
                    </span>
                  </td>
                  <td
                    style={{
                      padding: "3px 4px",
                      textAlign: "center",
                    }}
                  >
                    <button
                      onClick={() => onRemove(h.id)}
                      aria-label="Eliminar herramienta"
                      style={{
                        color: "var(--text-muted)",
                        display: "flex",
                        margin: "0 auto",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "var(--status-error)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "var(--text-muted)")
                      }
                    >
                      <Trash2 size={9} aria-hidden />
                    </button>
                  </td>
                </tr>
              );
            })}
            {/* Total herramientas */}
            <tr
              style={{
                background: "var(--bg-elevated)",
                borderTop: "2px solid var(--text-primary)",
              }}
            >
              <td
                colSpan={3}
                style={{
                  padding: "5px 8px",
                  fontSize: "9.5px",
                  fontWeight: 900,
                  letterSpacing: "0.10em",
                  textTransform: "uppercase",
                  color: "var(--text-secondary)",
                }}
              >
                TOTAL HERRAMIENTAS / EQUIPOS
              </td>
              <td style={{ padding: "5px 8px", textAlign: "right" }}>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: "12.5px",
                    fontWeight: 900,
                    color: "var(--text-secondary)",
                  }}
                >
                  {pesos(herrCost)}/{unidad}
                </span>
              </td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
