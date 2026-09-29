"use client";

/**
 * MaterialesTable — tabla editable de materiales de una partida APU (tab
 * "mat" de PartidaCard). Extraída de PartidaCard.tsx al dividir ese
 * archivo (backlog H4 auditoría ago-2026, 1286 líneas). Sin cambios de
 * comportamiento, solo movimiento de código.
 */

import type React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import type { MaterialAPU } from "@/lib/engines/apuEngine";
import { MONO, pesos } from "./apuShared";
import { si } from "./partidaCardShared";

export default function MaterialesTable({
  materiales,
  unidad,
  matCost,
  flashIds,
  onUpdate,
  onRemove,
}: {
  materiales: MaterialAPU[];
  unidad: string;
  matCost: number;
  flashIds: Set<string>;
  onUpdate: (id: string, patch: Partial<MaterialAPU>) => void;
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
                { h: "Unidad", w: "60px", a: "center" },
                { h: "Precio Comercial ($)", w: "120px", a: "right" },
                { h: "Consumo (insumo/UO)", w: "100px", a: "right" },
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
            {materiales.map((m, ri) => {
              const isError = m.consumo <= 0;
              const isFlash = flashIds.has(m.id);
              return (
                <tr
                  key={m.id}
                  style={{
                    background: isError
                      ? "#FFF8F8"
                      : ri % 2 === 0
                        ? "#FAFBFC"
                        : "#fff",
                    borderBottom: "1px solid #F1F5F9",
                  }}
                  onMouseEnter={(e) =>
                    !isError && (e.currentTarget.style.background = "#EEF4FF")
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
                    <div className="flex items-center gap-1">
                      {isError && (
                        <AlertTriangle
                          size={8}
                          style={{ color: "#DC2626", flexShrink: 0 }}
                        />
                      )}
                      <input
                        value={m.descripcion}
                        onChange={(e) =>
                          onUpdate(m.id, { descripcion: e.target.value })
                        }
                        style={{
                          ...si,
                          textAlign: "left",
                          color: isError ? "#DC2626" : "#1E3A5F",
                        }}
                        onFocus={(e) =>
                          (e.target.style.borderBottomColor = "#0EA5E9")
                        }
                        onBlur={(e) =>
                          (e.target.style.borderBottomColor = "transparent")
                        }
                      />
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "3px 6px",
                      textAlign: "center",
                    }}
                  >
                    <input
                      value={m.unidad}
                      onChange={(e) => onUpdate(m.id, { unidad: e.target.value })}
                      style={{
                        ...si,
                        textAlign: "center",
                        width: "48px",
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "#0EA5E9")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      type="number"
                      value={m.precioComercial}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          precioComercial: Number(e.target.value),
                        })
                      }
                      style={{ ...si, width: "100px" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "#0EA5E9")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      type="number"
                      step="0.01"
                      value={m.consumo}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          consumo: Number(e.target.value),
                        })
                      }
                      style={{
                        ...si,
                        width: "76px",
                        color: isError ? "#DC2626" : "#1E3A5F",
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = isError
                          ? "#DC2626"
                          : "#0EA5E9")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3px 8px", textAlign: "right" }}>
                    <span
                      style={{
                        fontFamily: MONO,
                        fontSize: "12.5px",
                        fontWeight: 700,
                        color: isFlash ? "#16A34A" : "#0EA5E9",
                        transition: "color 350ms ease",
                      }}
                    >
                      {pesos(m.costoUnitario ?? 0)}
                    </span>
                  </td>
                  <td
                    style={{
                      padding: "3px 4px",
                      textAlign: "center",
                    }}
                  >
                    <button
                      onClick={() => onRemove(m.id)}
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
            {/* Total materiales */}
            <tr
              style={{
                background: "#0F172A",
                borderTop: "2px solid #0EA5E9",
              }}
            >
              <td
                colSpan={4}
                style={{
                  padding: "5px 8px",
                  fontSize: "9.5px",
                  fontWeight: 900,
                  letterSpacing: "0.10em",
                  textTransform: "uppercase",
                  color: "#0EA5E9",
                }}
              >
                TOTAL MATERIALES
              </td>
              <td style={{ padding: "5px 8px", textAlign: "right" }}>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: "12.5px",
                    fontWeight: 900,
                    color: "#0EA5E9",
                  }}
                >
                  {pesos(matCost)}/{unidad}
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
