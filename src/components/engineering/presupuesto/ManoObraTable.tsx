"use client";

/**
 * ManoObraTable — tabla editable de mano de obra + leyes sociales de una
 * partida APU (tab "mo" de PartidaCard). Extraída de PartidaCard.tsx al
 * dividir ese archivo (backlog H4 auditoría ago-2026, 1286 líneas). Sin
 * cambios de comportamiento, solo movimiento de código.
 */

import type React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import type { ManoObraAPU } from "@/lib/engines/apuEngine";
import { MONO, pesos } from "./apuShared";
import { si } from "./partidaCardShared";

export default function ManoObraTable({
  manoObra,
  unidad,
  moCost,
  leyesPct,
  flashIds,
  onUpdate,
  onRemove,
}: {
  manoObra: ManoObraAPU[];
  unidad: string;
  moCost: number;
  leyesPct: number;
  flashIds: Set<string>;
  onUpdate: (id: string, patch: Partial<ManoObraAPU>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div
      className="rounded-xl overflow-hidden border"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div
        className="flex items-center gap-2 px-3 py-2"
        style={{
          background: "color-mix(in srgb, var(--primary) 6%, transparent)",
          borderBottom: "1px solid color-mix(in srgb, var(--primary) 15%, transparent)",
        }}
      >
        <AlertTriangle size={10} style={{ color: "var(--primary)" }} />
        <span
          className="text-[9.5px] font-black uppercase tracking-widest"
          style={{ color: "var(--primary)" }}
        >
          Leyes Sociales incluidas: {(leyesPct * 100).toFixed(0)}% sobre
          sueldo base (CT · DL 3.500 · Ley 16.744)
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: "var(--text-primary)" }}>
              {[
                { h: "Cargo", w: "auto", a: "left" },
                { h: "Jornada/HD ($)", w: "120px", a: "right" },
                { h: "Rendim. (HD/UO)", w: "110px", a: "right" },
                {
                  h: `Costo+LS ${(leyesPct * 100).toFixed(0)}% ($/UO)`,
                  w: "120px",
                  a: "right",
                },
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
            {manoObra.map((m, ri) => {
              const isError = (m.rendimientoHD ?? 0) <= 0;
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
                  <td style={{ padding: "3px 6px" }}>
                    <div className="flex items-center gap-1">
                      {isError && (
                        <AlertTriangle
                          size={8}
                          style={{ color: "var(--status-error)", flexShrink: 0 }}
                        />
                      )}
                      <input
                        aria-label="Cargo"
                        value={m.cargo}
                        onChange={(e) => onUpdate(m.id, { cargo: e.target.value })}
                        style={{
                          ...si,
                          textAlign: "left",
                          color: isError ? "var(--status-error)" : "var(--text-primary)",
                        }}
                        onFocus={(e) =>
                          (e.target.style.borderBottomColor = "var(--primary)")
                        }
                        onBlur={(e) =>
                          (e.target.style.borderBottomColor = "transparent")
                        }
                      />
                    </div>
                  </td>
                  <td style={{ padding: "3px 6px" }}>
                    <input
                      type="number"
                      aria-label="Jornada/HD ($)"
                      value={m.sueldoDiarioCLP}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          sueldoDiarioCLP: Number(e.target.value),
                        })
                      }
                      style={{ ...si, width: "100px" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "var(--primary)")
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
                      aria-label="Rendimiento (HD/UO)"
                      value={m.rendimientoHD}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          rendimientoHD: Number(e.target.value),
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
                          : "var(--primary)")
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
                        color: isFlash ? "var(--status-success)" : "var(--primary)",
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
                      aria-label="Eliminar mano de obra"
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
            {/* Total MO */}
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
                  color: "var(--primary)",
                }}
              >
                TOTAL MO + LEYES SOCIALES ({(leyesPct * 100).toFixed(0)}%)
              </td>
              <td style={{ padding: "5px 8px", textAlign: "right" }}>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: "12.5px",
                    fontWeight: 900,
                    color: "var(--primary)",
                  }}
                >
                  {pesos(moCost)}/{unidad}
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
