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
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: "var(--bg-base)" }}>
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
                    padding: "8px 8px",
                    textAlign: a as React.CSSProperties["textAlign"],
                    fontSize: "var(--tipo-caption)",
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    borderRight: "1px solid var(--border-subtle)",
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
                  <td style={{ padding: "3.0px 8px" }}>
                    <div className="flex items-center gap-2">
                      {isError && (
                        <AlertTriangle
                          size={8}
                          style={{ color: "var(--status-error)", flexShrink: 0 }}
                        />
                      )}
                      <input
                        aria-label="Descripción del material"
                        value={m.descripcion}
                        onChange={(e) =>
                          onUpdate(m.id, { descripcion: e.target.value })
                        }
                        style={{
                          ...si,
                          textAlign: "left",
                          color: isError ? "var(--status-error)" : "var(--text-primary)",
                        }}
                        onFocus={(e) =>
                          (e.target.style.borderBottomColor = "var(--text-primary)")
                        }
                        onBlur={(e) =>
                          (e.target.style.borderBottomColor = "transparent")
                        }
                      />
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "3.0px 8px",
                      textAlign: "center",
                    }}
                  >
                    <input
                      aria-label="Unidad del material"
                      value={m.unidad}
                      onChange={(e) => onUpdate(m.id, { unidad: e.target.value })}
                      style={{
                        ...si,
                        textAlign: "center",
                        width: "48px",
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "var(--text-primary)")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3.0px 8px" }}>
                    <input
                      type="number"
                      aria-label="Precio comercial ($)"
                      value={m.precioComercial}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          precioComercial: Number(e.target.value),
                        })
                      }
                      style={{ ...si, width: "100px" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "var(--text-primary)")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3.0px 8px" }}>
                    <input
                      type="number"
                      step="0.01"
                      aria-label="Consumo (insumo/UO)"
                      value={m.consumo}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          consumo: Number(e.target.value),
                        })
                      }
                      style={{
                        ...si,
                        width: "76px",
                        color: isError ? "var(--status-error)" : "var(--text-primary)",
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = isError
                          ? "var(--status-error)"
                          : "var(--text-primary)")
                      }
                      onBlur={(e) =>
                        (e.target.style.borderBottomColor = "transparent")
                      }
                    />
                  </td>
                  <td style={{ padding: "3.0px 8px", textAlign: "right" }}>
                    <span
                      style={{
                        fontFamily: MONO,
                        fontSize: "var(--tipo-caption)",
                        fontWeight: 700,
                        color: isFlash ? "var(--status-success)" : "var(--text-primary)",
                        transition: "color 350ms ease",
                      }}
                    >
                      {pesos(m.costoUnitario ?? 0)}
                    </span>
                  </td>
                  <td
                    style={{
                      padding: "3.0px 4.0px",
                      textAlign: "center",
                    }}
                  >
                    <button
                      onClick={() => onRemove(m.id)}
                      aria-label="Eliminar material"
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
            {/* Total materiales */}
            <tr
              style={{
                background: "var(--bg-elevated)",
                borderTop: "2px solid var(--text-primary)",
              }}
            >
              <td
                colSpan={4}
                style={{
                  padding: "8px 8px",
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 900,
                  letterSpacing: "0.10em",
                  textTransform: "uppercase",
                  color: "var(--text-primary)",
                }}
              >
                TOTAL MATERIALES
              </td>
              <td style={{ padding: "8px 8px", textAlign: "right" }}>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: "var(--tipo-caption)",
                    fontWeight: 900,
                    color: "var(--text-primary)",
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
