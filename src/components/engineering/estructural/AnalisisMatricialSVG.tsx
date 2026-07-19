"use client";

/**
 * Visualización SVG del modelo de Análisis Matricial 2D — estructura, apoyos,
 * cargas, y (tras resolver) forma deformada / diagrama de momento / diagrama
 * axial superpuestos. Auto-escala al viewBox según la geometría del modelo.
 */

import React, { useMemo } from "react";
import type {
  NodoMatricial,
  ElementoMatricial,
  CargaNodalMatricial,
  CargaDistribuidaMatricial,
  ResultadoAnalisisMatricial,
} from "@/lib/engines/analisisMatricial";

export type ModoVisualMatricial = "estructura" | "deformada" | "momento" | "axial";

interface Props {
  nodos: NodoMatricial[];
  elementos: ElementoMatricial[];
  cargasNodales: CargaNodalMatricial[];
  cargasDistribuidas: CargaDistribuidaMatricial[];
  resultado: ResultadoAnalisisMatricial | null;
  modoVisual: ModoVisualMatricial;
}

const W = 800;
const H = 460;
const MARGEN = 64;

export function AnalisisMatricialSVG({
  nodos,
  elementos,
  cargasNodales,
  cargasDistribuidas,
  resultado,
  modoVisual,
}: Props) {
  const geo = useMemo(() => {
    if (nodos.length === 0) return null;
    const xs = nodos.map((n) => n.x);
    const ys = nodos.map((n) => n.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;
    const scale = Math.min((W - 2 * MARGEN) / rangeX, (H - 2 * MARGEN) / rangeY);
    const toSvg = (x: number, y: number): [number, number] => [
      MARGEN + (x - minX) * scale,
      H - MARGEN - (y - minY) * scale,
    ];
    return { minX, maxX, minY, maxY, rangeX, rangeY, scale, toSvg };
  }, [nodos]);

  if (!geo) {
    return (
      <div className="flex items-center justify-center h-[300px] text-[12px] text-[var(--text-muted)]">
        Agrega al menos 2 nodos para visualizar el modelo.
      </div>
    );
  }

  const { toSvg, scale, rangeX, rangeY } = geo;
  const nodosPorId = new Map(nodos.map((n) => [n.id, n]));
  const resNodosPorId = new Map((resultado?.nodos ?? []).map((n) => [n.nodoId, n]));
  const resElemPorId = new Map((resultado?.elementos ?? []).map((e) => [e.elementoId, e]));

  const escalaDeformada =
    resultado && resultado.desplazamientoMaxMm > 1e-6
      ? (0.14 * Math.min(rangeX, rangeY) * 1000) / resultado.desplazamientoMaxMm
      : 0;
  const escalaMomento =
    resultado && resultado.momentoMaxKNm > 1e-6
      ? (0.12 * Math.min(rangeX, rangeY)) / resultado.momentoMaxKNm
      : 0;
  const escalaAxial =
    resultado && resultado.axialMaxKN > 1e-6
      ? (0.1 * Math.min(rangeX, rangeY)) / resultado.axialMaxKN
      : 0;

  const maxCargaNodal = Math.max(
    1e-6,
    ...cargasNodales.map((c) => Math.max(Math.abs(c.Fx ?? 0), Math.abs(c.Fy ?? 0))),
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
      {/* Grilla de fondo */}
      <defs>
        <pattern id="grid-matricial" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--border-subtle)" strokeWidth="0.5" />
        </pattern>
        <marker id="arrow-carga" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444" />
        </marker>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#grid-matricial)" />

      {/* Cargas distribuidas (fondo, detrás de los elementos) */}
      {modoVisual === "estructura" &&
        cargasDistribuidas.map((cd, i) => {
          const el = elementos.find((e) => e.id === cd.elementoId);
          if (!el) return null;
          const ni = nodosPorId.get(el.nodoI);
          const nj = nodosPorId.get(el.nodoJ);
          if (!ni || !nj) return null;
          const [x1, y1] = toSvg(ni.x, ni.y);
          const [x2, y2] = toSvg(nj.x, nj.y);
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const dir = (cd.wy ?? 0) < 0 || (cd.wx ?? 0) < 0 ? 1 : -1;
          const flechas = 5;
          const offset = 18 * dir * (ny > 0 ? -1 : 1);
          return (
            <g key={`cd-${i}`}>
              {Array.from({ length: flechas }).map((_, f) => {
                const t = (f + 0.5) / flechas;
                const px = x1 + dx * t;
                const py = y1 + dy * t;
                return (
                  <line
                    key={f}
                    x1={px + nx * offset}
                    y1={py + ny * offset}
                    x2={px}
                    y2={py}
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    markerEnd="url(#arrow-carga)"
                  />
                );
              })}
              <text
                x={(x1 + x2) / 2 + nx * (offset + 10)}
                y={(y1 + y2) / 2 + ny * (offset + 10)}
                fontSize="10"
                fill="#f59e0b"
                fontWeight="bold"
                textAnchor="middle"
              >
                w = {(cd.wy ?? cd.wx ?? 0).toFixed(1)} kN/m
              </text>
            </g>
          );
        })}

      {/* Elementos (estructura base) */}
      {elementos.map((el) => {
        const ni = nodosPorId.get(el.nodoI);
        const nj = nodosPorId.get(el.nodoJ);
        if (!ni || !nj) return null;
        const [x1, y1] = toSvg(ni.x, ni.y);
        const [x2, y2] = toSvg(nj.x, nj.y);
        const color = el.tipo === "portico" ? "var(--primary)" : "var(--accent)";
        return (
          <line
            key={el.id}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={color}
            strokeWidth={modoVisual === "estructura" ? 4 : 2}
            strokeLinecap="round"
            opacity={modoVisual === "estructura" ? 1 : 0.35}
          />
        );
      })}

      {/* Diagrama de momento (pórticos) */}
      {modoVisual === "momento" &&
        resultado &&
        elementos
          .filter((e) => e.tipo === "portico")
          .map((el) => {
            const r = resElemPorId.get(el.id);
            const ni = nodosPorId.get(el.nodoI);
            const nj = nodosPorId.get(el.nodoJ);
            if (!r || !ni || !nj) return null;
            const dx = nj.x - ni.x;
            const dy = nj.y - ni.y;
            const L = Math.hypot(dx, dy) || 1;
            const c = dx / L;
            const s = dy / L;
            const nx = -s;
            const ny = c;
            const puntos = r.diagramaM.map((p) => {
              const px = ni.x + c * p.x;
              const py = ni.y + s * p.x;
              const off = p.valor * escalaMomento;
              const [sx, sy] = toSvg(px + nx * off, py + ny * off);
              return `${sx},${sy}`;
            });
            const [bx1, by1] = toSvg(ni.x, ni.y);
            const [bx2, by2] = toSvg(nj.x, nj.y);
            return (
              <g key={`m-${el.id}`}>
                <polygon
                  points={`${bx1},${by1} ${puntos.join(" ")} ${bx2},${by2}`}
                  fill="#a855f7"
                  fillOpacity={0.25}
                  stroke="#a855f7"
                  strokeWidth={1.5}
                />
                <text
                  x={(bx1 + bx2) / 2}
                  y={(by1 + by2) / 2 - 8}
                  fontSize="10"
                  fill="#a855f7"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  Mmax {r.MmaxAbs.toFixed(1)} kN·m
                </text>
              </g>
            );
          })}

      {/* Diagrama axial (reticulados) */}
      {modoVisual === "axial" &&
        resultado &&
        elementos.map((el) => {
          const r = resElemPorId.get(el.id);
          const ni = nodosPorId.get(el.nodoI);
          const nj = nodosPorId.get(el.nodoJ);
          if (!r || !ni || !nj) return null;
          const [x1, y1] = toSvg(ni.x, ni.y);
          const [x2, y2] = toSvg(nj.x, nj.y);
          const traccion = r.N_i >= 0;
          const grosor = 2 + Math.min(10, Math.abs(r.N_i) * escalaAxial * 0.3);
          return (
            <g key={`n-${el.id}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={traccion ? "#10b981" : "#ef4444"}
                strokeWidth={grosor}
                strokeLinecap="round"
              />
              <text
                x={(x1 + x2) / 2}
                y={(y1 + y2) / 2 - 8}
                fontSize="10"
                fontWeight="bold"
                fill={traccion ? "#10b981" : "#ef4444"}
                textAnchor="middle"
              >
                {traccion ? "+" : ""}
                {r.N_i.toFixed(1)} kN {traccion ? "(T)" : "(C)"}
              </text>
            </g>
          );
        })}

      {/* Forma deformada */}
      {modoVisual === "deformada" &&
        resultado &&
        elementos.map((el) => {
          const ni = nodosPorId.get(el.nodoI);
          const nj = nodosPorId.get(el.nodoJ);
          const ri = resNodosPorId.get(el.nodoI);
          const rj = resNodosPorId.get(el.nodoJ);
          if (!ni || !nj || !ri || !rj) return null;
          // deflexión real (m) × factor de exageración adimensional → coordenadas de modelo
          const [x1, y1] = toSvg(
            ni.x + (ri.dx_mm / 1000) * escalaDeformada,
            ni.y + (ri.dy_mm / 1000) * escalaDeformada,
          );
          const [x2, y2] = toSvg(
            nj.x + (rj.dx_mm / 1000) * escalaDeformada,
            nj.y + (rj.dy_mm / 1000) * escalaDeformada,
          );
          return (
            <line
              key={`d-${el.id}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#ef4444"
              strokeWidth={2.5}
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
          );
        })}

      {/* Cargas nodales */}
      {modoVisual === "estructura" &&
        cargasNodales.map((c, i) => {
          const n = nodosPorId.get(c.nodoId);
          if (!n) return null;
          const [x, y] = toSvg(n.x, n.y);
          const els: React.ReactNode[] = [];
          if (c.Fx) {
            const largo = 30 * (Math.abs(c.Fx) / maxCargaNodal) + 15;
            const dir = c.Fx > 0 ? 1 : -1;
            els.push(
              <line
                key="fx"
                x1={x - dir * largo}
                y1={y}
                x2={x - 4 * dir}
                y2={y}
                stroke="#ef4444"
                strokeWidth={2.5}
                markerEnd="url(#arrow-carga)"
              />,
              <text key="fxl" x={x - dir * (largo + 6)} y={y + 4} fontSize="10" fill="#ef4444" fontWeight="bold" textAnchor={dir > 0 ? "end" : "start"}>
                {c.Fx} kN
              </text>,
            );
          }
          if (c.Fy) {
            const largo = 30 * (Math.abs(c.Fy) / maxCargaNodal) + 15;
            const dir = c.Fy > 0 ? -1 : 1; // Fy positivo en modelo = hacia arriba = svg -y
            els.push(
              <line
                key="fy"
                x1={x}
                y1={y - dir * largo}
                x2={x}
                y2={y - 4 * dir}
                stroke="#ef4444"
                strokeWidth={2.5}
                markerEnd="url(#arrow-carga)"
              />,
              <text key="fyl" x={x + 8} y={y - dir * (largo + 4)} fontSize="10" fill="#ef4444" fontWeight="bold">
                {c.Fy} kN
              </text>,
            );
          }
          return <g key={`cn-${i}`}>{els}</g>;
        })}

      {/* Nodos + apoyos */}
      {nodos.map((n) => {
        const [x, y] = toSvg(n.x, n.y);
        const restringido = n.restrFx || n.restrFy || n.restrMz;
        return (
          <g key={n.id} opacity={modoVisual === "estructura" ? 1 : 0.7}>
            {restringido && (
              <g>
                <polygon
                  points={`${x - 8},${y + 14} ${x + 8},${y + 14} ${x},${y + 2}`}
                  fill="var(--bg-elevated)"
                  stroke="var(--text-secondary)"
                  strokeWidth={1.5}
                />
                <line x1={x - 12} y1={y + 14} x2={x + 12} y2={y + 14} stroke="var(--text-secondary)" strokeWidth={1.5} />
                {[-8, -3, 2, 7].map((off) => (
                  <line
                    key={off}
                    x1={x + off}
                    y1={y + 14}
                    x2={x + off - 4}
                    y2={y + 20}
                    stroke="var(--text-secondary)"
                    strokeWidth={1}
                  />
                ))}
              </g>
            )}
            <circle cx={x} cy={y} r={6} fill="var(--bg-surface)" stroke="var(--text-primary)" strokeWidth={2} />
            <text x={x} y={y - 12} fontSize="11" fontWeight="bold" fill="var(--text-primary)" textAnchor="middle">
              {n.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
