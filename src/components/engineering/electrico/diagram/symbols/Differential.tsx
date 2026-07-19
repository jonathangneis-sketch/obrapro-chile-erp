import React from "react";

interface SymbolProps {
  x?: number;
  y?: number;
  scale?: number;
  color?: string;
  strokeWidth?: number;
  amps?: number;
  poles?: number;
  sensitivity?: number;
  label?: string;
}

export function Differential({
  x = 0,
  y = 0,
  scale = 1,
  color = "currentColor",
  strokeWidth = 1.5,
  amps,
  poles,
  sensitivity,
  label,
}: SymbolProps) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Línea principal */}
      <line
        x1={0}
        y1={-15}
        x2={0}
        y2={15}
        stroke={color}
        strokeWidth={strokeWidth}
      />

      {/* Símbolo IEC Diferencial (óvalo central) */}
      <ellipse
        cx={0}
        cy={0}
        rx={4}
        ry={8}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <path d="M 4 0 L 8 0" stroke={color} strokeWidth={strokeWidth} />
      <path d="M 8 -4 L 8 4" stroke={color} strokeWidth={strokeWidth} />

      <circle cx={0} cy={-15} r={1.5} fill={color} />
      <circle cx={0} cy={15} r={1.5} fill={color} />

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
      {(poles || amps) && (
        <text
          x={12}
          y={3}
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {poles ? `${poles}P` : ""}
          {amps ? ` ${amps}A` : ""}
        </text>
      )}
      {sensitivity && (
        <text
          x={12}
          y={11}
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {sensitivity} mA
        </text>
      )}
    </g>
  );
}
