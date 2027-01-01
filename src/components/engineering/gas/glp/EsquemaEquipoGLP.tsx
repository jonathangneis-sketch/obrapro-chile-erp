"use client";

/**
 * Dibujo del equipo de cilindros GLP. Toda la geometría sale de
 * `esquemaEquipoGLP` (función pura con prueba); aquí sólo se pinta con las
 * variables de color del sistema.
 */

import { B2BBadge } from "@/components/b2b";
import {
  DISPOSITIVOS_EQUIPO_GLP,
  esquemaEquipoGLP,
} from "@/lib/gas/esquemaEquipoGLP";

const TXT = {
  fill: "currentColor",
  fontFamily: "var(--font-mono, monospace)",
} as const;

export default function EsquemaEquipoGLP({
  enServicio,
  reposicion,
  capacidadKg,
}: {
  enServicio: number;
  reposicion: number;
  capacidadKg: number;
}) {
  const e = esquemaEquipoGLP({ enServicio, reposicion, capacidadKg });
  const ultimo = e.cilindros[e.cilindros.length - 1];
  const numeros: [number, number][] = [
    [e.regulador.x + e.regulador.ancho / 2, e.regulador.y - 10],
    [e.valvula.x + e.valvula.ancho / 2, e.valvula.y - 10],
    [e.te.cx, e.te.cy - e.te.r - 10],
  ];
  return (
    <div className="flex flex-col gap-4">
      <svg
        viewBox={`0 0 ${e.ancho} ${e.alto}`}
        role="img"
        aria-label={`Esquema del equipo: ${enServicio} cilindros en servicio y ${reposicion} de reposición. Regulador a 1,10–1,30 m del radier, válvula de corte general y te de prueba a 1 m.`}
        className="w-full max-w-[640px]"
        style={{ color: "var(--text-primary)" }}
      >
        <line
          x1={8}
          y1={e.radierY}
          x2={e.ancho - 8}
          y2={e.radierY}
          stroke="currentColor"
          strokeWidth={1.2}
        />
        <text x={8} y={e.radierY + 16} fontSize={10} {...TXT}>
          RADIER
        </text>
        {e.cilindros.map((c, i) => (
          <g key={i}>
            <rect
              x={c.x}
              y={c.y}
              width={c.ancho}
              height={c.alto}
              fill={c.enServicio ? "var(--text-primary)" : "none"}
              stroke="currentColor"
              strokeWidth={1.2}
              strokeDasharray={c.enServicio ? undefined : "3 2"}
            />
            <line
              x1={c.x + c.ancho / 2}
              y1={c.y}
              x2={c.x + c.ancho / 2}
              y2={e.ejeY}
              stroke="currentColor"
              strokeWidth={1}
            />
          </g>
        ))}
        {e.adicionales > 0 && ultimo && (
          <text
            x={ultimo.x + ultimo.ancho + 10}
            y={ultimo.y + 40}
            fontSize={11}
            {...TXT}
          >
            +{e.adicionales}
          </text>
        )}
        <line
          x1={e.colector.x1}
          y1={e.ejeY}
          x2={e.colector.x2}
          y2={e.ejeY}
          stroke="currentColor"
          strokeWidth={2}
        />
        <rect
          x={e.regulador.x}
          y={e.regulador.y}
          width={e.regulador.ancho}
          height={e.regulador.alto}
          fill="var(--bg-surface)"
          stroke="var(--primary)"
          strokeWidth={1.5}
        />
        <text
          x={e.regulador.x + e.regulador.ancho / 2}
          y={e.ejeY + 3.5}
          textAnchor="middle"
          fontSize={10}
          {...TXT}
        >
          REG
        </text>
        <line
          x1={e.regulador.x + e.regulador.ancho}
          y1={e.ejeY}
          x2={e.valvula.x}
          y2={e.ejeY}
          stroke="currentColor"
          strokeWidth={2}
        />
        <rect
          x={e.valvula.x}
          y={e.valvula.y}
          width={e.valvula.ancho}
          height={e.valvula.alto}
          fill="var(--bg-surface)"
          stroke="currentColor"
          strokeWidth={1.5}
        />
        <text
          x={e.valvula.x + e.valvula.ancho / 2}
          y={e.ejeY + 3.5}
          textAnchor="middle"
          fontSize={9.5}
          {...TXT}
        >
          V
        </text>
        <polyline
          points={`${e.valvula.x + e.valvula.ancho},${e.ejeY} ${e.bajada.x},${e.bajada.y1} ${e.bajada.x},${e.bajada.y2} ${e.te.cx - e.te.r},${e.te.cy}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        />
        <circle
          cx={e.te.cx}
          cy={e.te.cy}
          r={e.te.r}
          fill="var(--bg-surface)"
          stroke="currentColor"
          strokeWidth={1.5}
        />
        <text
          x={e.te.cx}
          y={e.te.cy + 3.5}
          textAnchor="middle"
          fontSize={9.5}
          {...TXT}
        >
          T
        </text>
        <line
          x1={e.salida.x1}
          y1={e.salida.y}
          x2={e.salida.x2 - 6}
          y2={e.salida.y}
          stroke="currentColor"
          strokeWidth={2}
        />
        <polygon
          points={`${e.salida.x2},${e.salida.y} ${e.salida.x2 - 8},${e.salida.y - 4} ${e.salida.x2 - 8},${e.salida.y + 4}`}
          fill="currentColor"
        />
        <text
          x={(e.salida.x1 + e.salida.x2) / 2}
          y={e.salida.y - 8}
          textAnchor="middle"
          fontSize={9.5}
          {...TXT}
        >
          a red
        </text>
        {e.cotas.map((c) => (
          <g key={c.texto} style={{ color: "var(--text-muted)" }}>
            <line
              x1={c.x}
              y1={c.yDesde}
              x2={c.x}
              y2={c.yHasta}
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <text
              x={c.x + 4}
              y={(c.yDesde + c.yHasta) / 2 + 12}
              fontSize={9.5}
              {...TXT}
            >
              {c.texto}
            </text>
          </g>
        ))}
        {numeros.map(([x, y], i) => (
          <text
            key={i}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize={10}
            fontWeight={700}
            {...TXT}
          >
            {i + 1}
          </text>
        ))}
      </svg>
      <p className="font-mono text-caption text-[var(--text-muted)]">
        {e.leyenda} · esquema sin escala salvo las alturas acotadas.
      </p>
      <ol className="flex flex-col gap-2">
        {DISPOSITIVOS_EQUIPO_GLP.map((d) => (
          <li
            key={d.id}
            className="flex flex-wrap items-baseline gap-2 text-caption text-[var(--text-secondary)]"
          >
            <span className="font-mono font-bold text-[var(--text-primary)]">
              {d.numero}
            </span>
            <span className="text-[var(--text-primary)]">{d.nombre}</span>
            <span className="min-w-0 flex-1">
              {d.ubicacion}
              {d.alturaM !== null &&
                (typeof d.alturaM === "number"
                  ? ` A ${String(d.alturaM).replace(".", ",")} m sobre el radier.`
                  : ` A ${d.alturaM.min.toFixed(2).replace(".", ",")}–${d.alturaM.max.toFixed(2).replace(".", ",")} m sobre el radier.`)}
            </span>
            <B2BBadge tono="neutro">
              {d.numeral === "verificar"
                ? "Numeral DS 66: verificar"
                : d.numeral}
            </B2BBadge>
          </li>
        ))}
      </ol>
    </div>
  );
}
