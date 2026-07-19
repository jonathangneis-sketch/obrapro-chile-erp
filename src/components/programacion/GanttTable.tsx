import React from "react";
import { Trash2, Network } from "lucide-react";
import type { TareaCalculada } from "@/lib/types/gantt";
import { format } from "date-fns";

interface GanttTableProps {
  calculadas: TareaCalculada[];
  onUpdateTarea: (id: string, updates: Partial<TareaCalculada>) => void;
  onDeleteTarea: (id: string) => void;
  onOpenDependencies: (id: string) => void;
}

export function GanttTable({
  calculadas,
  onUpdateTarea,
  onDeleteTarea,
  onOpenDependencies,
}: GanttTableProps) {
  const inputStyles: React.CSSProperties = {
    width: "100%",
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.375rem 0.5rem",
    fontSize: "0.75rem",
    fontFamily: "var(--font-mono, monospace)",
    fontWeight: 600,
    color: "var(--text-secondary)",
    outline: "none",
  };

  return (
    <div
      className="flex-shrink-0 w-full lg:w-[600px] flex flex-col"
      style={{
        borderRight: "1px solid var(--border-default)",
        background: "var(--bg-surface)",
      }}
    >
      {/* Header */}
      <div
        className="grid grid-cols-[minmax(140px,2fr)_90px_60px_80px_60px_40px] gap-2 px-4 py-3 sticky top-0 z-10 text-[10px] font-black uppercase tracking-widest"
        style={{
          borderBottom: "1px solid var(--border-default)",
          background: "var(--bg-elevated)",
          color: "var(--text-muted)",
        }}
      >
        <span>Actividad</span>
        <span>Inicio</span>
        <span className="text-center">Días</span>
        <span>Avance</span>
        <span className="text-center">Deps</span>
        <span></span>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto overflow-x-auto">
        <div className="min-w-[550px]">
          {calculadas.length === 0 ? (
            <div
              className="p-8 text-center text-sm font-semibold"
              style={{ color: "var(--text-muted)" }}
            >
              Sin actividades
            </div>
          ) : (
            calculadas.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-[minmax(140px,2fr)_95px_60px_70px_60px_40px] gap-2 items-center px-4 py-2 min-h-[44px] transition-colors"
                style={{
                  borderBottom: "1px solid var(--border-subtle)",
                  background: t.esRutaCritica
                    ? "rgba(220,38,38,0.04)"
                    : "transparent",
                }}
                onMouseEnter={(e) => {
                  if (!t.esRutaCritica)
                    e.currentTarget.style.background = "var(--bg-elevated)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = t.esRutaCritica
                    ? "rgba(220,38,38,0.04)"
                    : "transparent";
                }}
              >
                {/* Nombre */}
                <div className="flex items-center gap-2">
                  {t.esRutaCritica && (
                    <div
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{
                        background: "var(--status-error)",
                        boxShadow: "0 0 4px rgba(220,38,38,0.5)",
                      }}
                      title="Ruta Crítica"
                    />
                  )}
                  <input
                    value={t.nombre}
                    onChange={(e) =>
                      onUpdateTarea(t.id, { nombre: e.target.value })
                    }
                    style={{
                      ...inputStyles,
                      fontFamily: "var(--font-sans, sans-serif)",
                    }}
                    placeholder="Actividad..."
                  />
                </div>

                {/* Inicio */}
                <input
                  type="date"
                  value={format(t.inicio, "yyyy-MM-dd")}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val)
                      onUpdateTarea(t.id, {
                        inicio: new Date(val + "T12:00:00"),
                      });
                  }}
                  style={{ ...inputStyles, padding: "0.375rem 0.25rem" }}
                />

                {/* Duración */}
                <input
                  type="number"
                  min="1"
                  value={t.duracion}
                  onChange={(e) =>
                    onUpdateTarea(t.id, {
                      duracion: Math.max(1, Number(e.target.value)),
                    })
                  }
                  style={{
                    ...inputStyles,
                    textAlign: "center",
                    padding: "0.375rem 0.25rem",
                  }}
                />

                {/* Avance */}
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={t.avance}
                    onChange={(e) =>
                      onUpdateTarea(t.id, {
                        avance: Math.min(
                          100,
                          Math.max(0, Number(e.target.value)),
                        ),
                      })
                    }
                    style={{
                      ...inputStyles,
                      textAlign: "right",
                      padding: "0.375rem 0.25rem",
                    }}
                  />
                  <span
                    className="text-[10px] font-mono font-bold"
                    style={{ color: "var(--text-muted)" }}
                  >
                    %
                  </span>
                </div>

                {/* Dependencias */}
                <button
                  onClick={() => onOpenDependencies(t.id)}
                  className="flex items-center justify-center gap-1 h-[26px] rounded-md text-[10px] font-bold transition-colors"
                  style={
                    t.dependencias.length > 0
                      ? {
                          background: "var(--primary-muted)",
                          border: "1px solid rgba(45,107,228,0.3)",
                          color: "var(--primary)",
                        }
                      : {
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-muted)",
                        }
                  }
                >
                  <Network size={10} />
                  {t.dependencias.length > 0 ? t.dependencias.length : ""}
                </button>

                {/* Eliminar */}
                <button
                  onClick={() => onDeleteTarea(t.id)}
                  className="flex items-center justify-center w-7 h-7 ml-auto rounded-md transition-colors"
                  style={{ color: "var(--text-muted)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(220,38,38,0.08)";
                    e.currentTarget.style.color = "var(--status-error)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = "var(--text-muted)";
                  }}
                  title="Eliminar tarea"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
