import React from "react";
import type { TareaCalculada } from "@/lib/types/gantt";
import { differenceInDays, format, addDays } from "date-fns";

interface GanttSVGProps {
  tareas: TareaCalculada[];
  inicioProyecto: Date;
  finProyecto: Date;
}

export function GanttSVG({
  tareas,
  inicioProyecto,
  finProyecto,
}: GanttSVGProps) {
  const FILA_H = 44;

  // Calcular duración en días de calendario para el SVG
  const durTotalCalendario = Math.max(
    1,
    differenceInDays(finProyecto, inicioProyecto),
  );
  const svgH = tareas.length * FILA_H + 40;

  // Marcas de meses
  const meses: { x: number; label: string }[] = [];
  let cur = new Date(
    inicioProyecto.getFullYear(),
    inicioProyecto.getMonth(),
    1,
  );
  if (cur < inicioProyecto) cur = addDays(cur, 1); // just a simple loop

  while (cur <= finProyecto) {
    const frac = differenceInDays(cur, inicioProyecto) / durTotalCalendario;
    const x = Math.max(0, Math.min(100, Math.round(frac * 100)));
    meses.push({
      x,
      label: format(cur, "MMM yy"),
    });
    cur.setMonth(cur.getMonth() + 1);
  }

  // Hoy
  const hoy = new Date();
  const hoyFrac = differenceInDays(hoy, inicioProyecto) / durTotalCalendario;
  const hoyX = Math.max(0, Math.min(100, Math.round(hoyFrac * 100)));

  const W = Math.max(800, durTotalCalendario * 15); // 15px per day, minimum 800px

  return (
    <div
      className="w-full overflow-x-auto"
      style={{
        borderTop: "1px solid var(--border-default)",
        minHeight: "300px",
      }}
    >
      <div style={{ width: W }}>
        <svg
          viewBox={`0 0 ${W} ${svgH}`}
          className="block"
          style={{ width: W, height: svgH }}
        >
          {/* Fondo filas alternas */}
          {tareas.map((_, i) => (
            <rect
              key={i}
              x="0"
              y={i * FILA_H + 30}
              width={W}
              height={FILA_H}
              fill={i % 2 === 0 ? "var(--bg-elevated)" : "transparent"}
              fillOpacity={i % 2 === 0 ? 0.5 : 1}
            />
          ))}

          {/* Grid vertical meses */}
          {meses.map((m, i) => {
            const x = (m.x / 100) * W;
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1="0"
                  x2={x}
                  y2={svgH}
                  stroke="var(--border-default)"
                  strokeWidth="1"
                />
                <text
                  x={x + 4}
                  y="20"
                  fontSize="11"
                  fill="var(--text-muted)"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {m.label.toUpperCase()}
                </text>
              </g>
            );
          })}

          {/* Línea de hoy */}
          <line
            x1={(hoyX / 100) * W}
            y1="0"
            x2={(hoyX / 100) * W}
            y2={svgH}
            stroke="var(--status-warning)"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <text
            x={(hoyX / 100) * W + 4}
            y="12"
            fontSize="10"
            fill="var(--status-warning)"
            fontWeight="bold"
            fontFamily="monospace"
          >
            HOY
          </text>

          {/* Barras */}
          {tareas.map((t, i) => {
            const xStartFrac =
              differenceInDays(t.inicioTemprano, inicioProyecto) /
              durTotalCalendario;
            const xWidthFrac =
              differenceInDays(t.finTemprano, t.inicioTemprano) /
              durTotalCalendario;

            const xStart = xStartFrac * W;
            const xWidth = Math.max(10, xWidthFrac * W);
            const y = i * FILA_H + 30 + 10;
            const barH = FILA_H - 20;

            // Color via CSS vars — maps to --status-error, --status-success, --primary
            const barColor = t.esRutaCritica
              ? "var(--status-error)"
              : t.avance === 100
                ? "var(--status-success)"
                : "var(--primary)";

            const progW = (xWidth * t.avance) / 100;

            return (
              <g key={t.id}>
                {/* Barra de fondo (sin progreso) */}
                <rect
                  x={xStart}
                  y={y}
                  width={xWidth}
                  height={barH}
                  rx="4"
                  fill={barColor}
                  fillOpacity="0.2"
                />
                {/* Barra de progreso */}
                {progW > 0 && (
                  <rect
                    x={xStart}
                    y={y}
                    width={progW}
                    height={barH}
                    rx="4"
                    fill={barColor}
                    fillOpacity="0.9"
                  />
                )}
                {/* Etiqueta porcentaje */}
                {xWidth > 30 && (
                  <text
                    x={xStart + xWidth / 2}
                    y={y + barH / 2 + 3.5}
                    fontSize="10"
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {t.avance}%
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
