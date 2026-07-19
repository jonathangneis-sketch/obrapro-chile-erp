import React from "react";
import { ElectricalDiagramModel } from "./types";

interface LayoutSECProps {
  width: number;
  height: number;
  model: ElectricalDiagramModel;
  color?: string;
}

export function LayoutSEC({
  width,
  height,
  model,
  color = "currentColor",
}: LayoutSECProps) {
  const panelWidth = 280;
  const panelX = width - panelWidth;
  const margin = 10;

  // Líneas del marco
  return (
    <g>
      {/* Borde exterior completo */}
      <rect
        x={margin}
        y={margin}
        width={width - margin * 2}
        height={height - margin * 2}
        fill="none"
        stroke={color}
        strokeWidth={2}
      />

      {/* División del panel lateral */}
      <line
        x1={panelX}
        y1={margin}
        x2={panelX}
        y2={height - margin}
        stroke={color}
        strokeWidth={2}
      />

      {/* --- PANEL LATERAL (VIÑETA SEC) --- */}
      <g transform={`translate(${panelX}, ${margin})`}>
        {/* Sección 1: Título y Logotipo */}
        <g transform="translate(0, 0)">
          <rect
            x={0}
            y={0}
            width={panelWidth - margin}
            height={60}
            fill="none"
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={(panelWidth - margin) / 2}
            y={35}
            textAnchor="middle"
            fontSize={14}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="900"
          >
            DIAGRAMA UNILINEAL
          </text>
        </g>

        {/* Sección 2: Proyecto */}
        <g transform="translate(0, 60)">
          <rect
            x={0}
            y={0}
            width={panelWidth - margin}
            height={80}
            fill="none"
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={10}
            y={15}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            PROYECTO:
          </text>
          <text
            x={10}
            y={28}
            fontSize={9}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            {model.project.name.substring(0, 35)}
          </text>

          <text
            x={10}
            y={45}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            PROPIETARIO:
          </text>
          <text
            x={10}
            y={58}
            fontSize={9}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            {model.project.owner.substring(0, 35)}
          </text>

          <text
            x={10}
            y={71}
            fontSize={7}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            {model.project.address.substring(0, 45)}
          </text>
        </g>

        {/* Sección 3: Datos Técnicos */}
        <g transform="translate(0, 140)">
          <rect
            x={0}
            y={0}
            width={panelWidth - margin}
            height={100}
            fill="none"
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={10}
            y={15}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            ESPECIFICACIONES TÉCNICAS:
          </text>

          <text
            x={10}
            y={35}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Empalme:
          </text>
          <text
            x={120}
            y={35}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {model.service.type} {model.service.voltage}V{" "}
            {model.service.frequency}Hz
          </text>

          <text
            x={10}
            y={50}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Alimentador:
          </text>
          <text
            x={120}
            y={50}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {model.feeder.section} - {model.feeder.length}m
          </text>

          <text
            x={10}
            y={65}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Caída Tensión:
          </text>
          <text
            x={120}
            y={65}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {model.feeder.voltageDrop.toFixed(2)} %
          </text>

          <text
            x={10}
            y={80}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            I. Cortocircuito:
          </text>
          <text
            x={120}
            y={80}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {model.service.shortCircuit} kA
          </text>
        </g>

        {/* Sección 4: Cuadro de Cargas Resumen */}
        <g transform="translate(0, 240)">
          <rect
            x={0}
            y={0}
            width={panelWidth - margin}
            height={90}
            fill="none"
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={10}
            y={15}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            CUADRO DE CARGAS:
          </text>

          <text
            x={10}
            y={35}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Potencia Instalada:
          </text>
          <text
            x={140}
            y={35}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {(model.powerData.installedPowerW / 1000).toFixed(2)} kW
          </text>

          <text
            x={10}
            y={50}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Demanda Máxima:
          </text>
          <text
            x={140}
            y={50}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {(model.powerData.maxDemandW / 1000).toFixed(2)} kW
          </text>

          <text
            x={10}
            y={65}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Corriente Total:
          </text>
          <text
            x={140}
            y={65}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {model.powerData.totalCurrent.toFixed(2)} A
          </text>

          <text
            x={10}
            y={80}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            N° Circuitos:
          </text>
          <text
            x={140}
            y={80}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            {model.circuits.length}
          </text>
        </g>

        {/* Sección 5: Instalador SEC */}
        <g transform={`translate(0, ${height - margin * 2 - 120})`}>
          <rect
            x={0}
            y={0}
            width={panelWidth - margin}
            height={120}
            fill="none"
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={10}
            y={15}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="bold"
          >
            INSTALADOR AUTORIZADO SEC:
          </text>

          <text
            x={10}
            y={35}
            fontSize={9}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            {model.installer.name.substring(0, 35)}
          </text>
          <text
            x={10}
            y={50}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            RUT: {model.installer.rut}
          </text>
          <text
            x={10}
            y={65}
            fontSize={8}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            Licencia: {model.installer.license}
          </text>

          <line
            x1={10}
            y1={105}
            x2={panelWidth - margin - 10}
            y2={105}
            stroke={color}
            strokeWidth={0.5}
            strokeDasharray="2 2"
          />
          <text
            x={(panelWidth - margin) / 2}
            y={115}
            textAnchor="middle"
            fontSize={7}
            fill={color}
            fontFamily="JetBrains Mono, monospace"
          >
            FIRMA INSTALADOR
          </text>
        </g>
      </g>
    </g>
  );
}
