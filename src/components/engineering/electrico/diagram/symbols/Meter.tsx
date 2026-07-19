import React from "react";

interface SymbolProps {
  x?: number;
  y?: number;
  scale?: number;
  color?: string;
  strokeWidth?: number;
}

export function Meter({
  x = 0,
  y = 0,
  scale = 1,
  color = "currentColor",
  strokeWidth = 1.5,
}: SymbolProps) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Terminal de entrada */}
      <line
        x1={0}
        y1={-20}
        x2={0}
        y2={-14}
        stroke={color}
        strokeWidth={strokeWidth}
      />

      {/* Símbolo IEC Medidor: Rectángulo con texto */}
      <rect
        x={-14}
        y={-14}
        width={28}
        height={28}
        fill="white"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize={8}
        fill={color}
        fontFamily="JetBrains Mono, monospace"
        fontWeight="bold"
      >
        Wh
      </text>
      <text
        x={0}
        y={9}
        textAnchor="middle"
        fontSize={6}
        fill={color}
        fontFamily="JetBrains Mono, monospace"
      >
        Medidor
      </text>

      {/* Terminal de salida */}
      <line
        x1={0}
        y1={14}
        x2={0}
        y2={20}
        stroke={color}
        strokeWidth={strokeWidth}
      />
    </g>
  );
}
