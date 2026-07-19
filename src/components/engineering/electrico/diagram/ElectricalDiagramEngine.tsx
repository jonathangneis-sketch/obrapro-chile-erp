import React, { useRef } from "react";
import { ElectricalDiagramModel } from "./types";
import {
  Meter,
  Breaker,
  Differential,
  Ground,
  Busbar,
  CircuitLine,
} from "./symbols";
import { LayoutSEC } from "./LayoutSEC";

interface ElectricalDiagramEngineProps {
  model: ElectricalDiagramModel;
  id?: string;
}

export function ElectricalDiagramEngine({
  model,
  id = "diagrama-unilineal-sec",
}: ElectricalDiagramEngineProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Configuraciones de Layout
  const PANEL_WIDTH = 280;
  const MARGIN = 10;

  // Parámetros de espaciado
  const CIRCUIT_SPACING = 80;
  const NUM_CIRCUITS = model.circuits.length || 1;

  // Calcular dimensiones dinámicas
  const DIAGRAM_MIN_WIDTH = 600;
  const DIAGRAM_WIDTH = Math.max(
    DIAGRAM_MIN_WIDTH,
    NUM_CIRCUITS * CIRCUIT_SPACING + 150,
  );

  const CANVAS_WIDTH = DIAGRAM_WIDTH + PANEL_WIDTH;
  const CANVAS_HEIGHT = 650; // Altura estándar A4/A3 apaisado

  // Coordenadas base
  const START_X = MARGIN + 100;
  const Y_EMPALME = 60;
  const Y_MEDIDOR = 100;
  const Y_IG = 160;
  const Y_DIFF_GEN = 210;
  const Y_BARRA = 280;
  const Y_TIERRA = 230;

  const color = "#0f172a"; // slate-900 para estilo técnico plano

  return (
    <div className="w-full h-full flex flex-col relative bg-[var(--bg-surface)] border shadow-inner overflow-auto">
      <svg
        id={id}
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
        className="w-full h-auto min-w-[800px]"
        style={{ background: "white" }}
      >
        <defs>
          <style>
            {`
              text { font-family: 'JetBrains Mono', monospace; }
            `}
          </style>
        </defs>

        {/* 1. Marco y Viñeta SEC (Layout Derecho) */}
        <LayoutSEC
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          model={model}
          color={color}
        />

        {/* 2. Empalme y Medidor */}
        <Meter x={START_X} y={Y_MEDIDOR} color={color} />

        {/* Línea desde medidor a Interruptor General */}
        <line
          x1={START_X}
          y1={Y_MEDIDOR + 20}
          x2={START_X}
          y2={Y_IG - 15}
          stroke={color}
          strokeWidth={2}
        />
        <text
          x={START_X + 15}
          y={(Y_MEDIDOR + Y_IG) / 2}
          fontSize={7}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          Alimentador: {model.feeder.section}
        </text>

        {/* 3. Interruptor General */}
        <g>
          <rect
            x={START_X - 10}
            y={Y_IG - 15}
            width={20}
            height={30}
            fill="white"
          />
          <Breaker
            x={START_X}
            y={Y_IG}
            amps={model.mainBreaker.amps}
            poles={model.mainBreaker.poles}
            curve={model.mainBreaker.curve}
            capacity={model.mainBreaker.capacity}
            label="IG"
            color={color}
            strokeWidth={2}
          />
        </g>

        {/* Línea desde IG a Barra (pasando por diferencial general si existe) */}
        {model.mainDifferential ? (
          <>
            <line
              x1={START_X}
              y1={Y_IG + 15}
              x2={START_X}
              y2={Y_DIFF_GEN - 15}
              stroke={color}
              strokeWidth={2}
            />
            <g>
              <rect
                x={START_X - 10}
                y={Y_DIFF_GEN - 15}
                width={20}
                height={30}
                fill="white"
              />
              <Differential
                x={START_X}
                y={Y_DIFF_GEN}
                amps={model.mainDifferential.amps}
                poles={model.mainDifferential.poles}
                sensitivity={model.mainDifferential.sensitivity}
                label="ID General"
                color={color}
                strokeWidth={2}
              />
            </g>
            <line
              x1={START_X}
              y1={Y_DIFF_GEN + 15}
              x2={START_X}
              y2={Y_BARRA}
              stroke={color}
              strokeWidth={2}
            />
          </>
        ) : (
          <line
            x1={START_X}
            y1={Y_IG + 15}
            x2={START_X}
            y2={Y_BARRA}
            stroke={color}
            strokeWidth={2}
          />
        )}

        {/* 4. Puesta a Tierra */}
        {/* Derivación hacia la tierra de protección antes del IG o en la barra según sistema. Aquí lo ponemos en la línea principal */}
        <line
          x1={START_X}
          y1={Y_IG - 25}
          x2={START_X - 60}
          y2={Y_IG - 25}
          stroke={color}
          strokeWidth={1.5}
          strokeDasharray="4 2"
        />
        <line
          x1={START_X - 60}
          y1={Y_IG - 25}
          x2={START_X - 60}
          y2={Y_TIERRA}
          stroke={color}
          strokeWidth={1.5}
          strokeDasharray="4 2"
        />
        <Ground
          x={START_X - 60}
          y={Y_TIERRA + 10}
          resistance={model.grounding.resistance}
          electrode={model.grounding.electrode}
          color={color}
        />

        {/* 5. Barra de Distribución */}
        {/* Ancho de la barra dinámico según número de circuitos */}
        <Busbar
          x={START_X - 20}
          y={Y_BARRA}
          width={NUM_CIRCUITS * CIRCUIT_SPACING + 40}
          color={color}
        />

        {/* 6. Circuitos Derivados */}
        {model.circuits.map((circuit, index) => {
          const circuitX = START_X + 20 + index * CIRCUIT_SPACING;
          return (
            <CircuitLine
              key={circuit.id}
              x={circuitX}
              y={Y_BARRA}
              circuit={circuit}
              color={color}
            />
          );
        })}
      </svg>
    </div>
  );
}
