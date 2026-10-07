"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

/** Vista mínima de un tramo necesaria para renderizar el isométrico */
interface TramoVis {
  id: string;
  nombre: string;
  diametroInteriorMm: number;
  longitudFisicaM: number;
  artefacto?: string;
}

interface IsometricoGasProps {
  segments: TramoVis[];
  onImageGenerated?: (uri: string) => void;
}

export function IsometricoGas({
  segments,
  onImageGenerated,
}: IsometricoGasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUri, setDataUri] = useState<string>("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 800;
    canvas.height = 400;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (segments.length === 0) return;

    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.font = "12px Inter, sans-serif";

    let x = 100;
    let y = 100;

    ctx.beginPath();
    ctx.arc(x, y, 8, 0, 2 * Math.PI);
    ctx.fillStyle = "#f97316";
    ctx.fill();
    ctx.fillStyle = "#475569";
    ctx.font = "bold 12px Inter, sans-serif";
    ctx.fillText("INICIO RED", x - 30, y - 15);

    const angleDownRight = Math.PI / 6;
    const angleDownLeft = (5 * Math.PI) / 6;
    let isRight = true;
    ctx.font = "11px Inter, sans-serif";

    segments.forEach((seg) => {
      const angle = isRight ? angleDownRight : angleDownLeft;
      const pixelLength = Math.max(80, Math.min(200, seg.longitudFisicaM * 20));
      const nextX = x + Math.cos(angle) * pixelLength;
      const nextY = y + Math.sin(angle) * pixelLength;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nextX, nextY);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(nextX, nextY, 5, 0, 2 * Math.PI);
      ctx.fillStyle = "#ef4444";
      ctx.fill();

      ctx.fillStyle = "#64748b";
      const labelX = x + (nextX - x) / 2;
      const labelY = y + (nextY - y) / 2 - 10;
      ctx.fillText(
        `${seg.nombre} (Ø${seg.diametroInteriorMm}mm · ${seg.longitudFisicaM}m)`,
        labelX - 30,
        labelY,
      );

      if (seg.artefacto) {
        ctx.fillStyle = "#ea580c";
        ctx.font = "bold 12px Inter, sans-serif";
        ctx.fillText(
          `🔥 ${seg.artefacto}`,
          nextX + (isRight ? 10 : -100),
          nextY + 15,
        );
        ctx.font = "11px Inter, sans-serif";
      }

      x = nextX;
      y = nextY;
      isRight = !isRight;
    });

    const uri = canvas.toDataURL("image/png");
    setDataUri(uri);
    if (onImageGenerated) onImageGenerated(uri);
  }, [segments, onImageGenerated]);

  const downloadImage = () => {
    if (!dataUri) return;
    const link = document.createElement("a");
    link.download = "isometrico-gas.png";
    link.href = dataUri;
    link.click();
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 shadow-sm mt-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--status-warning)] animate-pulse" />
          Esquema Isométrico Autogenerado
        </h3>
        <button
          onClick={downloadImage}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-lg text-xs font-bold transition-all"
        >
          <Download size={14} /> Descargar PNG
        </button>
      </div>
      <div className="overflow-x-auto bg-[var(--bg-base)] rounded-xl p-2 @md:p-4 border border-[var(--border-subtle)]">
        <canvas
          ref={canvasRef}
          className="block mx-auto bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg shadow-sm"
          style={{ width: "800px", minWidth: "800px", height: "400px" }}
        />
      </div>
      <p className="text-[10px] text-[var(--text-muted)] mt-3 text-center uppercase tracking-wider">
        Esquema referencial isométrico generado automáticamente para Memoria TC6
        — DS N°66/2007 SEC.
      </p>
    </div>
  );
}
