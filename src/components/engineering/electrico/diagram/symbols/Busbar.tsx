import React from "react";

interface BusbarProps {
  x: number;
  y: number;
  width: number;
  color?: string;
  strokeWidth?: number;
}

export function Busbar({
  x,
  y,
  width,
  color = "currentColor",
  strokeWidth = 3,
}: BusbarProps) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <line
        x1={0}
        y1={0}
        x2={width}
        y2={0}
        stroke={color}
        strokeWidth={strokeWidth}
      />
    </g>
  );
}
