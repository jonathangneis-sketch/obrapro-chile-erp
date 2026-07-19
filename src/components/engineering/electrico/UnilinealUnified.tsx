"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, RefreshCw } from "lucide-react";

/** Vista estructural mínima de un circuito calculado (campos usados por el dibujo). */
interface CircuitoCalc {
  nombre: string;
  conexion: "mono" | "tri";
  disyuntor: number;
  seccion: string;
  potenciaTotal: number;
  longitud: number;
}

interface UnilinealUnifiedProps {
  calcs: CircuitoCalc[];
  tablero: {
    disyuntorGeneralIn: number;
    polos: string;
    lucesPiloto: number;
    proteccionPiloto: string;
  };
  empalme: { clase: string };
  potenciaTotal: number; // Instalada o Demandada
  gruposDiferencial: {
    id: string;
    capacidad: number;
    sensibilidad: number;
    circuitos: CircuitoCalc[];
  }[];
  onImageGenerated?: (uri: string) => void;
}

export const UnilinealUnified: React.FC<UnilinealUnifiedProps> = ({
  calcs,
  tablero,
  empalme,
  potenciaTotal,
  gruposDiferencial,
  onImageGenerated,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!canvasRef.current || calcs.length === 0) return;

    setIsGenerating(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpi = window.devicePixelRatio || 2;
    const width = Math.max(1200, 200 + calcs.length * 100);
    const height = 650;

    canvas.width = width * dpi;
    canvas.height = height * dpi;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Leer variables CSS del tema
    const styles = window.getComputedStyle(document.documentElement);
    const colorBg =
      styles.getPropertyValue("--color-hud-bg").trim() || "#0F172A";
    const colorGrid =
      styles.getPropertyValue("--color-hud-grid").trim() || "#1E293B";
    const colorPrimary =
      styles.getPropertyValue("--color-hud-primary").trim() || "#38BDF8";
    const colorText =
      styles.getPropertyValue("--color-hud-text").trim() || "#e2e8f0";
    const colorTextMuted =
      styles.getPropertyValue("--color-hud-text-muted").trim() || "#64748B";
    const colorWarning =
      styles.getPropertyValue("--color-hud-warning").trim() || "#fcd34d";
    const colorDanger =
      styles.getPropertyValue("--color-hud-danger").trim() || "#ef4444";
    const colorAccent =
      styles.getPropertyValue("--color-hud-accent").trim() || "#a78bfa";

    ctx.scale(dpi, dpi);
    ctx.clearRect(0, 0, width, height);

    // Fondo técnico CAD
    ctx.fillStyle = colorBg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = colorGrid;
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const drawText = (
      text: string,
      x: number,
      y: number,
      size = 12,
      bold = false,
      color = colorText,
      align: CanvasTextAlign = "left",
    ) => {
      ctx.font = `${bold ? "bold " : ""}${size}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
    };

    const drawLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color = colorPrimary,
      width = 2,
    ) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const startX = 120;
    const startY = 80;

    // Red Exterior
    drawLine(startX, 20, startX, startY);
    drawText("RED EXTERIOR", startX, 15, 14, true, colorTextMuted, "center");

    // Medidor
    ctx.beginPath();
    ctx.arc(startX, startY + 20, 20, 0, 2 * Math.PI);
    ctx.strokeStyle = colorWarning;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawText("M", startX, startY + 26, 18, true, colorWarning, "center");
    drawText(
      `Empalme ${empalme.clase}`,
      startX + 35,
      startY + 15,
      12,
      true,
      colorWarning,
      "left",
    );
    drawText(
      `P.Inst. ${(potenciaTotal / 1000).toFixed(2)} kW`,
      startX + 35,
      startY + 30,
      11,
      false,
      colorTextMuted,
      "left",
    );

    // Disyuntor General
    drawLine(startX, startY + 40, startX, startY + 100);
    ctx.strokeStyle = colorPrimary;
    ctx.strokeRect(startX - 15, startY + 100, 30, 40);
    drawLine(
      startX - 15,
      startY + 100,
      startX + 15,
      startY + 140,
      colorPrimary,
      1,
    );

    drawText(
      "DISYUNTOR GENERAL",
      startX + 35,
      startY + 115,
      12,
      true,
      colorText,
      "left",
    );
    drawText(
      `Curva C - ${tablero.polos}x${tablero.disyuntorGeneralIn}A`,
      startX + 35,
      startY + 130,
      11,
      false,
      colorPrimary,
      "left",
    );

    // Barra Principal
    drawLine(startX, startY + 140, startX, startY + 200);
    const barraWidth = width - 150;
    drawLine(startX, startY + 200, barraWidth, startY + 200, colorDanger, 4);
    drawText(
      "BARRAS DE DISTRIBUCIÓN TABLERO GENERAL",
      startX + 10,
      startY + 190,
      14,
      true,
      colorDanger,
      "left",
    );

    let currentX = startX + 60;

    // Dibujar Diferenciales y sus circuitos
    gruposDiferencial.forEach((dif) => {
      // Línea bajada a RCD
      drawLine(currentX, startY + 200, currentX, startY + 250);

      // Rectángulo RCD
      ctx.strokeRect(currentX - 20, startY + 250, 40, 30);
      drawText("RCD", currentX, startY + 270, 12, true, colorAccent, "center");
      drawText(
        dif.id,
        currentX + 25,
        startY + 260,
        11,
        true,
        colorAccent,
        "left",
      );
      drawText(
        `${dif.capacidad}A / ${dif.sensibilidad}mA`,
        currentX + 25,
        startY + 275,
        10,
        false,
        colorText,
        "left",
      );

      const difCircuits = dif.circuitos;
      const difBarW = Math.max(80, difCircuits.length * 90);

      // Barra secundaria del diferencial
      drawLine(currentX, startY + 280, currentX, startY + 310);
      drawLine(
        currentX,
        startY + 310,
        currentX + difBarW,
        startY + 310,
        colorAccent,
        3,
      );

      let cX = currentX + 20;

      difCircuits.forEach((circ) => {
        drawLine(cX, startY + 310, cX, startY + 360);

        // Termomagnético
        ctx.strokeRect(cX - 15, startY + 360, 30, 40);
        drawLine(cX - 15, startY + 360, cX + 15, startY + 400, colorPrimary, 1);

        const isTri = circ.conexion === "tri";
        const polos = isTri ? 3 : 1;

        drawText(
          circ.nombre.substring(0, 14),
          cX,
          startY + 420,
          10,
          true,
          colorText,
          "center",
        );
        drawText(
          `${polos}x${circ.disyuntor}A`,
          cX,
          startY + 435,
          12,
          true,
          colorPrimary,
          "center",
        );

        drawText(
          `${circ.seccion}`,
          cX,
          startY + 455,
          10,
          false,
          colorWarning,
          "center",
        );
        drawText(
          `${circ.potenciaTotal} W`,
          cX,
          startY + 470,
          10,
          false,
          colorDanger,
          "center",
        );
        drawText(
          `L:${circ.longitud}m`,
          cX,
          startY + 485,
          9,
          false,
          colorTextMuted,
          "center",
        );

        cX += 90;
      });

      currentX += difBarW + 50;
    });

    // Cuadro Informativo (Membrete)
    ctx.strokeStyle = colorPrimary;
    ctx.lineWidth = 2;
    ctx.strokeRect(width - 320, height - 120, 300, 100);
    drawText(
      "DIAGRAMA UNILINEAL",
      width - 310,
      height - 95,
      14,
      true,
      colorText,
      "left",
    );
    drawText(
      `Esquema Tablero General`,
      width - 310,
      height - 75,
      12,
      false,
      colorTextMuted,
      "left",
    );
    drawText(
      `P. Instalada: ${(potenciaTotal / 1000).toFixed(2)} kW`,
      width - 310,
      height - 55,
      12,
      false,
      colorWarning,
      "left",
    );
    drawText(
      `Generado Automáticamente por ObraPro`,
      width - 310,
      height - 35,
      10,
      false,
      colorPrimary,
      "left",
    );

    // Export Data URI
    setTimeout(() => {
      const dataUri = canvas.toDataURL("image/jpeg", 0.9);
      if (onImageGenerated) onImageGenerated(dataUri);
      setIsGenerating(false);
    }, 150);
  }, [
    calcs,
    tablero,
    empalme,
    potenciaTotal,
    gruposDiferencial,
    onImageGenerated,
  ]);

  return (
    <div className="flex flex-col gap-2 mt-6 p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-black text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
          <RefreshCw
            size={14}
            className={
              isGenerating ? "animate-spin text-blue-500" : "text-[var(--text-muted)]"
            }
          />
          Diagrama Unilineal Autogenerado
        </h3>
        <button
          onClick={() => {
            if (canvasRef.current) {
              const link = document.createElement("a");
              link.download = "Diagrama_Unilineal.jpg";
              link.href = canvasRef.current.toDataURL("image/jpeg", 1.0);
              link.click();
            }
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0F172A] hover:bg-[var(--bg-surface)] text-white rounded text-[9px] font-black uppercase transition-all"
        >
          <Download size={11} /> Descargar HD
        </button>
      </div>

      <div
        className="w-full overflow-x-auto rounded-lg border border-[var(--border-default)] bg-[#0F172A] p-2"
        style={{
          backgroundColor: "var(--color-hud-bg)",
          borderColor: "var(--color-hud-grid)",
        }}
      >
        <canvas ref={canvasRef} className="max-w-none" />
      </div>
    </div>
  );
};
