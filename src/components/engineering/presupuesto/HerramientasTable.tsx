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
      style={{ borderColor: "#E2E8F0" }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: "#0F172A" }}>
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
                    color: "#A8B5C8", // legible sobre thead oscuro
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
                      ? "#FFF8F8"
                      : ri % 2 === 0
                        ? "#FAFBFC"
                        : "#fff",
                    borderBottom: "1px solid #F1F5F9",
                  }}
                  onMouseEnter={(e) =>
                    !isError && (e.currentTarget.style.background = "#F5F0FF")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = isError
                      ? "#FFF8F8"
                      : ri % 2 === 0
                        ? "#FAFBFC"
                        : "#fff")
                  }
                >
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      value={h.descripcion}
                      onChange={(e) =>
                        onUpdate(h.id, {
                          descripcion: e.target.value,
                        })
                      }
                      style={{ ...si, textAlign: "left" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "#A855F7")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      type="number"
                      value={h.precioHerramienta}
                      onChange={(e) =>
                        onUpdate(h.id, {
                          precioHerramienta: Number(e.target.value),
                        })
                      }
                      style={{ ...si, width: "110px" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "#A855F7")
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
                      value={h.factorDesgaste}
                      onChange={(e) =>
                        onUpdate(h.id, {
                          factorDesgaste: Number(e.target.value),
                        })
                      }
                      style={{
                        ...si,
                        width: "90px",
                        color: isError ? "#DC2626" : "#1E3A5F",
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = isError
                          ? "#DC2626"
                          : "#A855F7")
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
                        color: isFlash ? "#16A34A" : "#A855F7",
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
                      style={{
                        color: "#94A3B8",
                        display: "flex",
                        margin: "0 auto",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "#DC2626")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "#94A3B8")
                      }
                    >
                      <Trash2 size={9} />
                    </button>
                  </td>
                </tr>
              );
            })}
            {/* Total herramientas */}
            <tr
              style={{
                background: "#0F172A",
                borderTop: "2px solid #A855F7",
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
                  color: "#A855F7",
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
                    color: "#A855F7",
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
