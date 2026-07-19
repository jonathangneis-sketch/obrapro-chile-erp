import React from "react";

interface SymbolProps {
  x?: number;
  y?: number;
  scale?: number;
  color?: string;
  strokeWidth?: number;
  resistance?: number;
  electrode?: string;
}

export function Ground({
  x = 0,
  y = 0,
  scale = 1,
  color = "currentColor",
  strokeWidth = 1.5,
  resistance,
  electrode,
}: SymbolProps) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <line
        x1={0}
        y1={-10}
        x2={0}
        y2={0}
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <line
        x1={-8}
        y1={0}
        x2={8}
        y2={0}
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <line
        x1={-5}
        y1={3}
        x2={5}
        y2={3}
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <line
        x1={-2}
        y1={6}
        x2={2}
        y2={6}
        stroke={color}
        strokeWidth={strokeWidth}
      />

      {electrode && (
        <text
          x={12}
          y={2}
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          {electrode}
        </text>
      )}
      {resistance !== undefined && (
        <text
          x={12}
          y={10}
          fontSize={6}
          fill={color}
          fontFamily="JetBrains Mono, monospace"
        >
          R = {resistance} Ω
        </text>
      )}
    </g>
  );
}
