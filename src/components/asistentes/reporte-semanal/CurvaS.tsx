"use client";

import { useEffect, useRef, useState } from "react";
import {
  descripcionCurva,
  fmt,
  fmtFecha,
  geometriaCurva,
  puntosSvg,
  type PuntoCurva,
} from "@/lib/domain/asistentes/reporteSemanal";

/**
 * Curva S programada vs. real. Sobria: el real en tinta (trazo continuo grueso), el
 * programado en gris punteado y una regla fina en el cierre de la semana. Sin
 * relleno, sin degradados y sin colores de decoración: se lee igual impresa en
 * blanco y negro. La geometría es la misma que usa el PDF (`geometriaCurva`).
 *
 * Mide su ancho real (ResizeObserver) para que el texto de los ejes nunca se
 * encoja por debajo de 10 px en 360 px de pantalla. Debajo hay una tabla con los
 * mismos datos para lector de pantalla y para quien prefiera leer las cifras.
 */
export function CurvaS({ curva, finSemana, sinGantt }: { curva: PuntoCurva[]; finSemana: string; sinGantt: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setAncho(Math.floor(el.clientWidth));
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const alto = ancho > 0 && ancho < 480 ? 230 : 290;
  const g = ancho > 0 ? geometriaCurva(curva, { ancho, alto, finSemana }) : null;

  return (
    <div>
      <div ref={caja} className="w-full" style={{ minHeight: alto }}>
        {g === null ? null : g.vacia ? (
          <p className="border border-dashed border-[var(--border-default)] p-5 text-center text-[13px] text-[var(--text-secondary)]">
            No hay datos para dibujar la curva S.
          </p>
        ) : (
          <svg width={g.ancho} height={g.alto} viewBox={`0 0 ${g.ancho} ${g.alto}`} role="img" aria-label={descripcionCurva(curva)} className="block max-w-full">
            {g.marcasY.map((m) => (
              <g key={m.etiqueta}>
                <line x1={g.area.x0} x2={g.area.x1} y1={m.posicion} y2={m.posicion} style={{ stroke: m.valor === 0 ? "var(--text-primary)" : "var(--border-subtle)" }} strokeWidth={m.valor === 0 ? 1 : 1} />
                <text x={g.area.x0 - 6} y={m.posicion + 3.5} textAnchor="end" fontSize={10} className="font-mono" style={{ fill: "var(--text-muted)" }}>
                  {m.etiqueta}
                </text>
              </g>
            ))}
            {g.marcasX.map((m) => (
              <text key={m.fecha} x={m.posicion} y={g.alto - 8} textAnchor="middle" fontSize={10} className="font-mono" style={{ fill: "var(--text-muted)" }}>
                {m.etiqueta}
              </text>
            ))}
            {g.xSemana !== null ? (
              <line x1={g.xSemana} x2={g.xSemana} y1={g.area.y0} y2={g.area.y1} strokeDasharray="2 3" style={{ stroke: "var(--text-primary)" }} strokeWidth={1} />
            ) : null}
            {g.programado.map((t, i) => (
              <polyline key={`p${i}`} points={puntosSvg(t)} fill="none" strokeDasharray="5 4" strokeWidth={1.6} style={{ stroke: "var(--text-muted)" }} />
            ))}
            {g.real.map((t, i) => (
              <polyline key={`r${i}`} points={puntosSvg(t)} fill="none" strokeWidth={2.4} strokeLinejoin="round" style={{ stroke: "var(--text-primary)" }} />
            ))}
            {g.puntosReales.map((p) => (
              <circle key={p.fecha} cx={p.x} cy={p.y} r={3} style={{ fill: "var(--text-primary)" }}>
                <title>{`${fmtFecha(p.fecha)}: real ${fmt(p.valor)} %`}</title>
              </circle>
            ))}
          </svg>
        )}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]" aria-label="Leyenda">
        <li className="flex items-center gap-2">
          <svg width="22" height="8" aria-hidden>
            <line x1="0" x2="22" y1="4" y2="4" strokeWidth="2.4" style={{ stroke: "var(--text-primary)" }} />
          </svg>
          Real acumulado
        </li>
        <li className="flex items-center gap-2">
          <svg width="22" height="8" aria-hidden>
            <line x1="0" x2="22" y1="4" y2="4" strokeWidth="1.6" strokeDasharray="5 4" style={{ stroke: "var(--text-muted)" }} />
          </svg>
          {sinGantt ? "Programado (no hay Carta Gantt)" : "Programado"}
        </li>
        <li className="flex items-center gap-2">
          <svg width="22" height="8" aria-hidden>
            <line x1="0" x2="22" y1="4" y2="4" strokeWidth="1" strokeDasharray="2 3" style={{ stroke: "var(--text-primary)" }} />
          </svg>
          Cierre de la semana
        </li>
      </ul>

      {curva.length > 0 ? (
        <details className="mt-3 border border-[var(--border-default)]">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            Ver los datos de la curva
          </summary>
          <div className="max-h-72 overflow-auto border-t border-[var(--border-default)]">
            <table className="w-full text-left text-[12px]">
              <caption className="sr-only">Avance programado y real acumulado por semana</caption>
              <thead className="sticky top-0 bg-[var(--bg-elevated)]">
                <tr className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">
                  <th scope="col" className="px-3 py-2">Fecha</th>
                  <th scope="col" className="px-3 py-2 text-right">Programado</th>
                  <th scope="col" className="px-3 py-2 text-right">Real</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {curva.map((p) => (
                  <tr key={p.fecha} className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-1.5">{fmtFecha(p.fecha)}</td>
                    <td className="px-3 py-1.5 text-right">{p.programado === null ? "—" : `${fmt(p.programado)} %`}</td>
                    <td className="px-3 py-1.5 text-right">{p.real === null ? "—" : `${fmt(p.real)} %`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}
