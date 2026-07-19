import React from "react";
import { Breaker } from "./Breaker";
import { Differential } from "./Differential";
import { CircuitModel } from "../types";

interface CircuitLineProps {
  x: number;
  y: number; // Y of the busbar
  circuit: CircuitModel;
  color?: string;
  strokeWidth?: number;
}

export function CircuitLine({
  x,
  y,
  circuit,
  color = "currentColor",
  strokeWidth = 1.5,
}: CircuitLineProps) {
  // Dimensiones
  const lineLength = 220;
  const breakerY = y + 40;
  const diffY = y + 90;
  const loadY = y + 160;
  const endY = y + lineLength;

  return (
    <g>
      {/* Línea principal vertical (se corta en los componentes por los bg blancos, o la dibujamos continua y los componentes tienen fill blanco) */}
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={endY}
        stroke={color}
        strokeWidth={strokeWidth}
      />

      {/* Conexión a la barra (punto) */}
      <circle cx={x} cy={y} r={2.5} fill={color} />

      {/* Número de circuito */}
      <text
        x={x}
        y={y - 8}
        textAnchor="middle"
        fontSize={8}
        fill={color}
        fontFamily="JetBrains Mono, monospace"
        fontWeight="bold"
      >
        C{circuit.id}
      </text>

      {/* Termomagnético */}
      <g transform={`translate(0, 0)`}>
        {/* Fondo blanco para ocultar la línea */}
        <rect
          x={x - 10}
          y={breakerY - 15}
          width={20}
          height={30}
          fill="white"
        />
        <Breaker
          x={x}
          y={breakerY}
          amps={circuit.breaker.amps}
          poles={circuit.breaker.poles}
          curve={circuit.breaker.curve}
          capacity={circuit.breaker.capacity}
          color={color}
          strokeWidth={strokeWidth}
        />
      </g>

      {/* Diferencial (opcional) */}
      {circuit.differential && (
        <g transform={`translate(0, 0)`}>
          <rect x={x - 10} y={diffY - 15} width={20} height={30} fill="white" />
          <Differential
            x={x}
            y={diffY}
            amps={circuit.differential.amps}
            poles={circuit.differential.poles}
            sensitivity={circuit.differential.sensitivity}
            color={color}
            strokeWidth={strokeWidth}
          />
        </g>
      )}

      {/* Consumo / Carga al final */}
      <g transform={`translate(0, 0)`}>
        <rect x={x - 15} y={loadY - 15} width={30} height={30} fill="white" />

        {/* Lógica simple de ícono según loadType */}
        {circuit.loadType.toLowerCase().includes("alumbrado") ? (
          <g transform={`translate(${x}, ${loadY})`}>
            <circle
              cx={0}
              cy={0}
              r={8}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
            />
            <path
              d="M -5 -5 L 5 5 M -5 5 L 5 -5"
              stroke={color}
              strokeWidth={strokeWidth}
            />
          </g>
        ) : circuit.loadType.toLowerCase().includes("enchufe") ? (
          <g transform={`translate(${x}, ${loadY})`}>
            <path
              d="M -8 0 A 8 8 0 0 0 8 0 Z"
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
            />
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={-8}
              stroke={color}
              strokeWidth={strokeWidth}
            />
          </g>
        ) : circuit.loadType.toLowerCase().includes("motor") ? (
          <g transform={`translate(${x}, ${loadY})`}>
            <circle
              cx={0}
              cy={0}
              r={10}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
            />
            <text
              x={0}
              y={3}
              textAnchor="middle"
              fontSize={9}
              fill={color}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="bold"
            >
              M
            </text>
          </g>
        ) : (
          <g transform={`translate(${x}, ${loadY})`}>
            <rect
              x={-8}
              y={-8}
              width={16}
              height={16}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
            />
          </g>
        )}

        {/* Textos del circuito al fondo */}
        <text
          x={x}
          y={loadY + 18}
          textAnchor="middle"
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
          fontWeight="bold"
        >
          {circuit.name}
        </text>
        <text
          x={x}
          y={loadY + 26}
          textAnchor="middle"
          fontSize={5.5}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {circuit.powerW} W / {circuit.currentA.toFixed(1)} A
        </text>
        <text
          x={x}
          y={loadY + 34}
          textAnchor="middle"
          fontSize={5.5}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {circuit.conductor.section} ({circuit.conductor.type})
        </text>
        <text
          x={x}
          y={loadY + 42}
          textAnchor="middle"
          fontSize={5.5}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          L: {circuit.length}m / ΔV: {circuit.voltageDrop.toFixed(1)}%
        </text>
        <text
          x={x}
          y={loadY + 50}
          textAnchor="middle"
          fontSize={5.5}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          Ducto: {circuit.pipe}
        </text>
      </g>
    </g>
  );
}
