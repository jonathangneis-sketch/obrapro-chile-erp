import React from "react";

interface SymbolProps {
  x?: number;
  y?: number;
  scale?: number;
  color?: string;
  strokeWidth?: number;
  amps?: number;
  poles?: number;
  curve?: string;
  capacity?: number;
  label?: string;
}

export function Breaker({
  x = 0,
  y = 0,
  scale = 1,
  color = "currentColor",
  strokeWidth = 1.5,
  amps,
  poles,
  curve,
  capacity,
  label,
}: SymbolProps) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Línea principal pasante */}
      <line
        x1={0}
        y1={-15}
        x2={0}
        y2={15}
        stroke={color}
        strokeWidth={strokeWidth}
      />

      {/* Símbolo IEC Termomagnético (cruz y medio círculo) */}
      <path
        d="M -4 -4 L 4 4 M -4 4 L 4 -4"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <path
        d="M 0 -8 C 6 -8 6 0 0 0"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <circle cx={0} cy={-15} r={1.5} fill={color} />
      <circle cx={0} cy={15} r={1.5} fill={color} />

      {/* Caja exterior opcional para delimitar el componente según estándar constructivo */}
      <rect
        x={-8}
        y={-10}
        width={16}
        height={20}
        fill="none"
        stroke={color}
        strokeWidth={0.5}
        strokeDasharray="2 2"
      />

      {/* Textos técnicos */}
      {label && (
        <text
          x={12}
          y={-5}
          fontSize={7}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
          fontWeight="bold"
        >
          {label}
        </text>
      )}
      {(poles || amps || curve) && (
        <text
          x={12}
          y={3}
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {poles ? `${poles}P` : ""}
          {amps ? ` ${amps}A` : ""}
          {curve ? ` Curva ${curve}` : ""}
        </text>
      )}
      {capacity && (
        <text
          x={12}
          y={11}
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {capacity} kA
        </text>
      )}
    </g>
  );
}
