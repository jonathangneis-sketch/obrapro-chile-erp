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
      style={{ borderColor: "#E2E8F0" }}
    >
      <div
        className="flex items-center gap-2 px-3 py-2"
        style={{
          background: "rgba(249,115,22,0.06)",
          borderBottom: "1px solid rgba(249,115,22,0.15)",
        }}
      >
        <AlertTriangle size={10} style={{ color: "#F97316" }} />
        <span
          className="text-[9.5px] font-black uppercase tracking-widest"
          style={{ color: "#F97316" }}
        >
          Leyes Sociales incluidas: {(leyesPct * 100).toFixed(0)}% sobre
          sueldo base (CT · DL 3.500 · Ley 16.744)
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: "#0F172A" }}>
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
            {manoObra.map((m, ri) => {
              const isError = (m.rendimientoHD ?? 0) <= 0;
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
                    !isError && (e.currentTarget.style.background = "#FFF5ED")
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
                        value={m.cargo}
                        onChange={(e) => onUpdate(m.id, { cargo: e.target.value })}
                        style={{
                          ...si,
                          textAlign: "left",
                          color: isError ? "#DC2626" : "#1E3A5F",
                        }}
                        onFocus={(e) =>
                          (e.target.style.borderBottomColor = "#F97316")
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
                      value={m.sueldoDiarioCLP}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          sueldoDiarioCLP: Number(e.target.value),
                        })
                      }
                      style={{ ...si, width: "100px" }}
                      onFocus={(e) =>
                        (e.target.style.borderBottomColor = "#F97316")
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
                      value={m.rendimientoHD}
                      onChange={(e) =>
                        onUpdate(m.id, {
                          rendimientoHD: Number(e.target.value),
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
                          : "#F97316")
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
                        color: isFlash ? "#16A34A" : "#F97316",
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
            {/* Total MO */}
            <tr
              style={{
                background: "#0F172A",
                borderTop: "2px solid #F97316",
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
                  color: "#F97316",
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
                    color: "#F97316",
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
